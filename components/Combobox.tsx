"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";

export type ComboOption = { value: string; label: string; hint?: string };

type Props = {
  label?: string;
  options: ComboOption[];
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
};

// Pilihan dengan pencarian: ketik sebagian nama (huruf besar/kecil bebas, urutan kata bebas),
// panah atas/bawah untuk memilih, Enter untuk memilih, Esc untuk menutup.
export default function Combobox({ label, options, value, onChange, placeholder = "Ketik untuk mencari", required, disabled, className }: Props) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [cur, setCur] = useState(0);

  const selected = options.find((o) => o.value === value);

  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return options;
    return options.filter((o) => {
      const t = (o.label + " " + (o.hint ?? "")).toLowerCase();
      return words.every((w) => t.includes(w));
    });
  }, [options, q]);

  useEffect(() => setCur(0), [q, open]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) {
        setOpen(false);
        setQ("");
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  useEffect(() => {
    list.current?.children[cur]?.scrollIntoView({ block: "nearest" });
  }, [cur]);

  function pick(o: ComboOption) {
    onChange(o.value);
    setOpen(false);
    setQ("");
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setCur((c) => Math.min(shown.length - 1, c + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCur((c) => Math.max(0, c - 1));
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      if (shown[cur]) pick(shown[cur]);
    } else if (e.key === "Escape" && open) {
      e.stopPropagation();
      setOpen(false);
      setQ("");
    }
  }

  return (
    <div className={["arc-field", "combo", className].filter(Boolean).join(" ")} ref={box}>
      {label && <label htmlFor={id}>{label}</label>}
      <div className="comboInput">
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={id + "-list"}
          aria-autocomplete="list"
          autoComplete="off"
          disabled={disabled}
          placeholder={selected && !open ? undefined : placeholder}
          value={open ? q : selected?.label ?? ""}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onKeyDown={onKey}
        />
        {value && !disabled ? (
          <button type="button" className="comboBtn" aria-label="Hapus pilihan" onClick={() => { onChange(""); setQ(""); }}>
            <X size={16} strokeWidth={1.75} />
          </button>
        ) : (
          <ChevronDown size={18} strokeWidth={1.75} className="comboChev" aria-hidden="true" />
        )}
        {/* Agar atribut required pada form tetap bekerja */}
        {required && <input className="comboReq" tabIndex={-1} aria-hidden="true" required value={value} onChange={() => {}} />}
      </div>
      {open && (
        <ul className="comboList" role="listbox" id={id + "-list"} ref={list}>
          {shown.length === 0 && <li className="comboEmpty">Tidak ada yang cocok</li>}
          {shown.map((o, i) => (
            <li
              key={o.value}
              role="option"
              aria-selected={o.value === value}
              className={[i === cur ? "cur" : "", o.value === value ? "sel" : ""].join(" ")}
              onMouseEnter={() => setCur(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(o);
              }}
            >
              {o.label}
              {o.hint && <small>{o.hint}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
