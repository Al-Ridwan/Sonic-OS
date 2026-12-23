import React from 'react';

export interface NoticeProps {
  children: React.ReactNode;
  className?: string;
}

export const Notice: React.FC<NoticeProps> = ({ children, className = '' }) => (
  <div
    className={`rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200 ${className}`.trim()}
  >
    {children}
  </div>
);
