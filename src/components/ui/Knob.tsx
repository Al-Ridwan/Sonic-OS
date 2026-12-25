import React from 'react';

export interface KnobProps {
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  className?: string;
  labelClassName?: string;
  inputClassName?: string;
  title?: string;
  learnId?: string;
  showValue?: boolean;
  formatValue?: (value: number) => string;
}

export const Knob: React.FC<KnobProps> = ({
  label,
  value,
  min,
  max,
  step,
  onChange,
  className = '',
  labelClassName = '',
  inputClassName = '',
  title,
  learnId,
  showValue = true,
  formatValue,
}) => (
  <label className={`text-sm text-slate-200 flex items-center gap-2 ${className}`.trim()}>
    {label ? <span className={`min-w-20 ${labelClassName}`.trim()}>{label}</span> : null}
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      title={title ?? label}
      aria-label={label}
      data-midi-learn-id={learnId}
      onChange={e => onChange(Number(e.target.value))}
      className={`accent-cyan-400 ${inputClassName}`.trim()}
    />
    {showValue ? (
      <span className="min-w-12 text-right font-mono text-xs text-cyan-200">
        {formatValue ? formatValue(value) : Number.isInteger(value) ? String(value) : value.toFixed(2)}
      </span>
    ) : null}
  </label>
);
