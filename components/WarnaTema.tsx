"use client";

import { useEffect, useRef, useState } from "react";
import { Palette, Check } from "lucide-react";

export const WARNA = [
  { key: "kuning", label: "Kuning", color: "#ffd43b" },
  { key: "zamrud", label: "Zamrud", color: "#2fbf8a" },
  { key: "samudra", label: "Samudra", color: "#4f8cff" },
  { key: "ungu", label: "Ungu", color: "#9b6bff" },
  { key: "mawar", label: "Mawar", color: "#ff6b8b" },
  { key: "jingga", label: "Jingga", color: "#ff8a3d" },
] as const;

const KUNCI = "am-warna";

export default function WarnaTema() {
  const [open, setOpen] = useState(false);
  const [warna, setWarna] = useState("kuning");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const a = document.documentElement.getAttribute("data-warna");
    if (a && WARNA.some((w) => w.key === a)) setWarna(a);
  }, []);

  useEffect(() => {
    if (!open) return;
    const klik = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", klik);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", klik);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  function pilih(key: string) {
    setWarna(key);
    const el = document.documentElement;
    if (key === "kuning") el.removeAttribute("data-warna");
    else el.setAttribute("data-warna", key);
    try {
      localStorage.setItem(KUNCI, key);
    } catch {}
    setOpen(false);
  }

  return (
    <div className="warnaBox" ref={box}>
      <button
        type="button"
        className="arc-btn arc-btn-secondary arc-btn-md arc-icon"
        aria-label="Pilih warna tema"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Palette size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {open && (
        <div className="warnaPop" role="menu" aria-label="Warna tema">
          <b>Warna tema</b>
          <div className="warnaGrid">
            {WARNA.map((w) => (
              <button key={w.key} type="button" role="menuitemradio" aria-checked={warna === w.key} className={warna === w.key ? "warnaOpsi on" : "warnaOpsi"} onClick={() => pilih(w.key)}>
                <i style={{ background: w.color }}>{warna === w.key && <Check size={16} strokeWidth={3} aria-hidden="true" />}</i>
                <span>{w.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
