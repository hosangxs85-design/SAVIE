import React from 'react';
import { AlertCircle, BookOpen } from 'lucide-react';

interface SavieButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
}

export const SavieButton: React.FC<SavieButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap';
  const sizing = size === 'sm' ? 'h-9 px-3 text-xs' : 'min-h-[44px] px-5 text-sm';
  const style =
    variant === 'primary'
      ? 'bg-blue-700 hover:bg-blue-800 text-white shadow-sm'
      : variant === 'danger'
        ? 'border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40'
        : variant === 'ghost'
          ? 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          : 'border border-slate-200 dark:border-slate-700 bg-[var(--savie-surface)] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800';

  return (
    <button className={`${base} ${sizing} ${style} ${className}`} {...rest}>
      {children}
    </button>
  );
};

export const SavieLoadingState: React.FC<{ title?: string; description?: string }> = ({
  title = 'Đang tải dữ liệu SAVIE…',
  description,
}) => (
  <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
    <div className="w-8 h-8 border-2 border-blue-700 border-t-transparent rounded-full animate-spin mb-3" />
    <p className="font-savie-serif text-base font-semibold text-slate-900 dark:text-white">
      {title}
    </p>
    {description && (
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">{description}</p>
    )}
  </div>
);

export const SavieEmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="py-10 px-6 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-[var(--savie-surface)]">
    <BookOpen className="w-7 h-7 text-blue-700 dark:text-blue-400 mx-auto mb-2.5 opacity-80" />
    <p className="font-savie-serif text-base font-semibold text-slate-900 dark:text-white">
      {title}
    </p>
    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);

export const SavieErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = 'Đã xảy ra sự cố', message, onRetry }) => (
  <div className="p-5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-900 dark:text-red-100 text-xs flex items-start gap-3">
    <AlertCircle className="w-5 h-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
    <div className="flex-1">
      <p className="font-semibold text-sm mb-1">{title}</p>
      <p className="opacity-90 leading-relaxed">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 h-8 px-3 rounded-lg bg-red-700 text-white font-semibold"
        >
          Thử lại
        </button>
      )}
    </div>
  </div>
);
