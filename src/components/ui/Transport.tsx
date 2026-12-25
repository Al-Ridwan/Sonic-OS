import React from 'react';
import { Circle, Play, Square } from 'lucide-react';
import { Button } from './Button';

export interface TransportProps {
  playing: boolean;
  onToggle: () => void;
  playLabel: string;
  stopLabel: string;
  disabled?: boolean;
  filledIcons?: boolean;
  className?: string;
  stopVariant?: 'neon' | 'danger';
  record?: boolean;
}

export const Transport: React.FC<TransportProps> = ({
  playing,
  onToggle,
  playLabel,
  stopLabel,
  disabled,
  filledIcons = false,
  className = '',
  stopVariant = 'neon',
  record = false,
}) => {
  const iconClass = filledIcons ? 'w-3.5 h-3.5 fill-current' : 'w-3.5 h-3.5';
  const variant = playing && (stopVariant === 'danger' || record) ? 'danger' : 'neon';

  return (
    <Button
      variant={variant}
      onClick={onToggle}
      disabled={disabled}
      className={className}
    >
      {playing ? <Square className={iconClass} /> : record ? <Circle className="w-3.5 h-3.5 fill-current" /> : <Play className={iconClass} />}
      {playing ? stopLabel : playLabel}
    </Button>
  );
};
