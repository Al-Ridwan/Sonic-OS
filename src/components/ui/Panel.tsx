import React from 'react';

export interface PanelProps extends React.HTMLAttributes<HTMLDivElement> {
  subtle?: boolean;
}

export const Panel: React.FC<PanelProps> = ({
  subtle = false,
  className = '',
  children,
  ...props
}) => (
  <div
    className={`${subtle ? 'glass-subtle rounded-xl' : 'glass rounded-2xl'} ${className}`.trim()}
    {...props}
  >
    {children}
  </div>
);
