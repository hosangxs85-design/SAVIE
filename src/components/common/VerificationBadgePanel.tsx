import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  summarizeBookCompleteness,
  VERIFICATION_LABELS_VI,
} from '../../lib/bibliographicMatcher';
import { isSafeHttpUrl } from '../../lib/errors';
import type { SavieVerificationInfo, VerificationStatus } from '../../types/savie';

interface VerificationBadgePanelProps {
  verification: SavieVerificationInfo;
  legalSourceUrl?: string | null;
  dataSourceUrl?: string | null;
  coverImageSourceUrl?: string | null;
  coverProvider?: string;
  compact?: boolean;
}

const STATUS_STYLE: Record<
  VerificationStatus,
  { text: string; icon: React.ComponentType<{ className?: string }> }
> = {
  verified: {
    text: 'text-emerald-700 dark:text-emerald-400',
    icon: CheckCircle2,
  },
  partially_verified: {
    text: 'text-blue-700 dark:text-blue-400',
    icon: Clock,
  },
  pending: {
    text: 'text-amber-700 dark:text-amber-400',
    icon: Clock,
  },
  unverified: {
    text: 'text-slate-600 dark:text-slate-400',
    icon: AlertCircle,
  },
  restricted: {
    text: 'text-rose-700 dark:text-rose-400',
    icon: ShieldAlert,
  },
};

export const VerificationBadgePanel: React.FC<VerificationBadgePanelProps> = ({
  verification,
  legalSourceUrl,
  dataSourceUrl,
  coverImageSourceUrl,
  coverProvider,
  compact = false,
}) => {
  const summary = summarizeBookCompleteness(verification);
  const rows: { label: string; status: VerificationStatus }[] = [
    { label: 'Thư mục tác phẩm', status: verification.metadataStatus },
    { label: 'Ảnh bìa thật', status: verification.coverStatus },
    { label: 'Ấn bản & ISBN', status: verification.editionStatus },
    { label: 'Mục lục chương', status: verification.tocStatus },
    { label: 'Nội dung đọc', status: verification.contentStatus },
    { label: 'Tình trạng bản quyền', status: verification.copyrightStatus },
  ];

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 p-3.5 text-xs space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck
            className={`w-4 h-4 shrink-0 ${
              summary.isComplete
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-blue-700 dark:text-blue-400'
            }`}
          />
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">
              Hệ thống kiểm chứng SAVIE · {summary.label}
            </p>
            {summary.missingComponents.length > 0 && (
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                Cần bổ sung: {summary.missingComponents.join(', ')}
              </p>
            )}
          </div>
        </div>
      </div>

      <dl
        className={`grid ${
          compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'
        } gap-x-4 gap-y-2 pt-2 border-t border-slate-200/70 dark:border-slate-800`}
      >
        {rows.map((row) => {
          const meta = STATUS_STYLE[row.status];
          const Icon = meta.icon;
          return (
            <div key={row.label} className="min-w-0">
              <dt className="text-[11px] text-slate-500 truncate">{row.label}</dt>
              <dd className={`font-semibold inline-flex items-center gap-1 mt-0.5 ${meta.text}`}>
                <Icon className="w-3 h-3 shrink-0" />
                <span className="truncate">{VERIFICATION_LABELS_VI[row.status]}</span>
              </dd>
            </div>
          );
        })}
      </dl>

      {(dataSourceUrl || legalSourceUrl || coverImageSourceUrl || verification.verificationSources.length > 0) && (
        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
          {coverProvider && (
            <p>
              <span className="text-slate-500">Nguồn bìa:</span>{' '}
              <strong className="text-slate-800 dark:text-slate-200">{coverProvider}</strong>
            </p>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5">
            {dataSourceUrl && isSafeHttpUrl(dataSourceUrl) && (
              <a
                href={dataSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline font-medium"
              >
                <span>Nguồn thư mục gốc</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {legalSourceUrl && isSafeHttpUrl(legalSourceUrl) && (
              <a
                href={legalSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline font-medium"
              >
                <span>Nguồn văn bản hợp pháp</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {coverImageSourceUrl && isSafeHttpUrl(coverImageSourceUrl) && (
              <a
                href={coverImageSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline font-medium"
              >
                <span>URL ảnh bìa xác thực</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
