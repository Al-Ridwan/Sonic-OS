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
}) => (
  <label className={`text-xs text-slate-300 flex items-center gap-2 ${className}`.trim()}>
    {label ? <span className={labelClassName}>{label}</span> : null}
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
      className={inputClassName}
    />
  </label>
);
