import React from 'react';

export type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement>;

export const Select: React.FC<SelectProps> = ({ className = '', children, ...props }) => (
  <select
    className={`bg-[#080d1a] border border-cyan-500/35 rounded-xl px-3 py-1.5 text-xs text-cyan-200 outline-none ${className}`.trim()}
    {...props}
  >
    {children}
  </select>
);
