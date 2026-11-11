"use client";
import * as React from "react";

type Option = { value: string; label: string };
type Props = {
  label: string;
  options: Option[];
  value?: string;
  onValueChange?: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
};

export function Select({ label, options, value, onValueChange, placeholder, required, disabled, className, id }: Props) {
  const auto = React.useId();
  const fid = id ?? auto;
  return (
    <div className={["arc-field", className].filter(Boolean).join(" ")}>
      <label htmlFor={fid}>{label}</label>
      <select id={fid} value={value ?? ""} required={required} disabled={disabled} onChange={(e) => onValueChange?.(e.target.value)}>
        <option value="" disabled={required}>
          {placeholder ?? "Pilih"}
        </option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
