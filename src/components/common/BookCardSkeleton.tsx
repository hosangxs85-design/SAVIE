import React from 'react';

export const BookCardSkeleton: React.FC<{ count?: number }> = ({ count = 8 }) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="space-y-3 animate-pulse">
          <div className="aspect-[5/8] rounded-xl bg-[var(--savie-paper)] border border-[var(--savie-border)]" />
          <div className="space-y-2">
            <div className="h-4 w-3/4 rounded bg-[var(--savie-paper)]" />
            <div className="h-3 w-1/2 rounded bg-[var(--savie-paper)]" />
          </div>
        </div>
      ))}
    </div>
  );
};
