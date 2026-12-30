"use client";

// Knop saklar siang-malam (gaya JPZIS final): ketuk sekali Terang/Gelap.
// Tanpa pilihan warna, tanpa mode Sistem. Gaya di app/ui-paket.css (.knopTema).
export default function KnopTema({
  theme,
  onToggle,
}: {
  theme: "light" | "dark";
  onToggle: (next: "light" | "dark") => void;
}) {
  const dark = theme === "dark";
  return (
    <button
      type="button"
      className={dark ? "knopTema malam" : "knopTema siang"}
      role="switch"
      aria-checked={dark}
      aria-label={dark ? "Tema gelap, ketuk untuk tema terang" : "Tema terang, ketuk untuk tema gelap"}
      title={dark ? "Tema terang" : "Tema gelap"}
      onClick={() => onToggle(dark ? "light" : "dark")}
    >
      <span className="knopLangit" aria-hidden="true">
        <i className="knopBintang b1" />
        <i className="knopBintang b2" />
        <i className="knopBintang b3" />
        <i className="knopGunung g1" />
        <i className="knopGunung g2" />
      </span>
      <span className="knopBulat" aria-hidden="true">
        <i className="knopKawah k1" />
        <i className="knopKawah k2" />
      </span>
    </button>
  );
}
