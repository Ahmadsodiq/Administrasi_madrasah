"use client";
import * as React from "react";
import { Search, X } from "lucide-react";

type Props = {
  label: string;
  value: string;
  onValueChange: (v: string) => void;
  placeholder?: string;
  className?: string;
};

export function SearchField({ label, value, onValueChange, placeholder, className }: Props) {
  return (
    <div className={["arc-search", className].filter(Boolean).join(" ")}>
      <Search size={18} strokeWidth={1.75} aria-hidden="true" />
      <input type="search" aria-label={label} placeholder={placeholder} value={value} onChange={(e) => onValueChange(e.target.value)} />
      {value && (
        <button type="button" aria-label="Hapus pencarian" onClick={() => onValueChange("")}>
          <X size={16} strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
}
