import React from 'react';

interface SavieLogoProps {
  compact?: boolean;
}

export const SavieLogo: React.FC<SavieLogoProps> = ({ compact = false }) => {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 32 28"
        className="w-7 h-6 text-blue-700 dark:text-blue-400 shrink-0"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M3 6.2C3 4.98 3.98 4 5.2 4H13c1.66 0 3 1.34 3 3v16.2c0-1.44-1.26-2.6-2.8-2.6H5.2A2.2 2.2 0 0 1 3 18.4V6.2Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M29 6.2C29 4.98 28.02 4 26.8 4H19c-1.66 0-3 1.34-3 3v16.2c0-1.44 1.26-2.6 2.8-2.6h8a2.2 2.2 0 0 0 2.2-2.2V6.2Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M16 7v16"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
        <span className="font-savie-serif text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
          SAVIE
        </span>
        {!compact && (
          <span className="hidden sm:inline text-[11px] font-semibold tracking-[0.14em] uppercase text-blue-700 dark:text-blue-400">
            Reading
          </span>
        )}
      </span>
    </span>
  );
};
