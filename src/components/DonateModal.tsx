import React from 'react';
import { X } from 'lucide-react';

interface DonateModalProps {
  open: boolean;
  onClose: () => void;
}

export const DonateModal: React.FC<DonateModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="don"
      id="don"
      role="dialog"
      aria-modal="true"
      aria-label="Ủng hộ Khoaverse phát triển"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="don-g">
        <div className="flex items-center justify-between w-full px-1">
          <b className="text-[11px] font-bold uppercase tracking-[0.1em]">Ủng hộ web phát triển</b>
          <button
            type="button"
            className="w-8 h-8 rounded-full bg-white/70 border border-black/10 grid place-items-center"
            onClick={onClose}
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean SVG QR Representation */}
        <div className="w-56 h-56 rounded-2xl bg-white p-4 shadow-md border border-black/10 flex flex-col items-center justify-center">
          <svg viewBox="0 0 120 120" className="w-full h-full" aria-label="Mã QR ủng hộ Khoaverse">
            <rect width="120" height="120" fill="#ffffff" />
            {/* Finder squares */}
            <rect x="8" y="8" width="28" height="28" fill="none" stroke="#141414" strokeWidth="5" />
            <rect x="17" y="17" width="10" height="10" fill="#1F3FB0" />
            <rect x="84" y="8" width="28" height="28" fill="none" stroke="#141414" strokeWidth="5" />
            <rect x="93" y="17" width="10" height="10" fill="#1F3FB0" />
            <rect x="8" y="84" width="28" height="28" fill="none" stroke="#141414" strokeWidth="5" />
            <rect x="17" y="93" width="10" height="10" fill="#1F3FB0" />
            {/* Data matrix blocks */}
            <rect x="44" y="10" width="8" height="8" fill="#141414" />
            <rect x="58" y="10" width="8" height="8" fill="#141414" />
            <rect x="70" y="18" width="8" height="8" fill="#141414" />
            <rect x="44" y="26" width="16" height="8" fill="#141414" />
            <rect x="10" y="44" width="8" height="14" fill="#141414" />
            <rect x="26" y="46" width="12" height="8" fill="#141414" />
            <rect x="46" y="46" width="28" height="28" rx="4" fill="#1F3FB0" />
            <text x="60" y="64" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700">
              KV
            </text>
            <rect x="84" y="46" width="10" height="8" fill="#141414" />
            <rect x="102" y="46" width="10" height="16" fill="#141414" />
            <rect x="84" y="64" width="12" height="12" fill="#141414" />
            <rect x="44" y="84" width="10" height="10" fill="#141414" />
            <rect x="62" y="84" width="14" height="8" fill="#141414" />
            <rect x="84" y="84" width="12" height="12" fill="#141414" />
            <rect x="102" y="88" width="10" height="22" fill="#141414" />
            <rect x="46" y="102" width="24" height="8" fill="#141414" />
            <rect x="78" y="102" width="16" height="8" fill="#141414" />
          </svg>
        </div>

        <p className="text-xs text-center opacity-80 leading-relaxed max-w-xs">
          Cảm ơn bạn đã đồng hành cùng <strong>Khoaverse</strong>. Mọi đóng góp giúp duy trì máy chủ lưu trữ sách và phát triển tính năng mới.
        </p>
      </div>
    </div>
  );
};
