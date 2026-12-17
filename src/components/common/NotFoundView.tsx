import React from 'react';
import { ArrowLeft, Compass } from 'lucide-react';
import { SavieButton } from './SavieUI';

interface NotFoundViewProps {
  title?: string;
  description?: string;
  onBackHome: () => void;
  onOpenLibrary: () => void;
}

export const NotFoundView: React.FC<NotFoundViewProps> = ({
  title = 'Không tìm thấy trang yêu cầu',
  description = 'Đường dẫn hoặc tài liệu bạn đang tìm có thể đã đổi vị trí hoặc không tồn tại.',
  onBackHome,
  onOpenLibrary,
}) => {
  return (
    <div className="min-h-[calc(100vh-4rem)] pb-20 px-4 flex items-center justify-center bg-[var(--savie-bg)]">
      <div className="max-w-md w-full bg-[var(--savie-surface)] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
          <Compass className="w-6 h-6" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700 dark:text-blue-400 mb-1">
          404 · SAVIE Digital Library
        </p>
        <h1 className="font-savie-serif text-2xl font-semibold text-slate-900 dark:text-white mb-2">
          {title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
          {description}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <SavieButton variant="primary" onClick={onOpenLibrary}>
            <span>Mở Kệ sách 3D</span>
          </SavieButton>
          <SavieButton variant="secondary" onClick={onBackHome}>
            <ArrowLeft className="w-4 h-4" />
            <span>Về Trang chủ</span>
          </SavieButton>
        </div>
      </div>
    </div>
  );
};
