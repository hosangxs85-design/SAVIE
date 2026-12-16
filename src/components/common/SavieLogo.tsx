import React from 'react';

interface SavieLogoProps {
  compact?: boolean;
}

export const SavieLogo: React.FC<SavieLogoProps> = ({ compact = false }) => {
  return (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        viewBox="0 0 32 32"
        className="w-7 h-7 text-[var(--savie-blue)] shrink-0"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="3"
          y="4"
          width="11"
          height="24"
          rx="2.5"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M14 6.5C14 5.1 15.1 4 16.5 4H26a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3h-9.5A2.5 2.5 0 0 1 14 25.5v-19Z"
          fill="currentColor"
          fillOpacity="0.12"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path d="M7.5 9.5v13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M18.5 11h6M18.5 15.5h4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      {!compact && (
        <span className="font-display text-xl font-semibold tracking-tight text-[var(--savie-ink)]">
          SAVIE
        </span>
      )}
    </span>
  );
};
