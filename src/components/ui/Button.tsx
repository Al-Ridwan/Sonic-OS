import React from 'react';

export type ButtonVariant =
  | 'neon'
  | 'ghost'
  | 'toggle'
  | 'tab'
  | 'pill'
  | 'success'
  | 'danger'
  | 'mic'
  | 'accent';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  active?: boolean;
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  neon: 'btn-neon px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40',
  ghost:
    'px-3 py-1.5 rounded-xl border border-slate-700 hover:border-cyan-400 text-xs text-slate-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
  toggle:
    'px-3 py-1.5 rounded-xl border text-xs flex items-center gap-1.5 cursor-pointer',
  tab: 'px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer',
  pill: 'px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer',
  success:
    'px-3 py-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-semibold text-emerald-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-40',
  danger:
    'px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border border-rose-400 bg-rose-500/20 text-rose-200',
  mic: 'px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer',
  accent:
    'px-3 py-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-semibold text-cyan-200 flex items-center gap-1.5 cursor-pointer',
};

function activeClass(variant: ButtonVariant, active: boolean | undefined): string {
  if (variant === 'tab') {
    return active ? 'pill-active border' : 'text-slate-400';
  }
  if (variant === 'pill') {
    return active ? 'pill-active' : 'border-slate-700/80 text-slate-400 hover:text-white';
  }
  if (variant === 'toggle') {
    return active
      ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200'
      : 'border-slate-700 text-slate-400';
  }
  if (variant === 'mic') {
    return active
      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
      : 'border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200';
  }
  return '';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'ghost',
  active,
  className = '',
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    className={`${VARIANT_CLASS[variant]} ${activeClass(variant, active)} ${className}`.trim()}
    {...props}
  />
);
