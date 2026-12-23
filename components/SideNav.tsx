"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { ComponentType } from "react";
import { sc } from "../lib/teks";

type Item = readonly [string, ComponentType<any>];
type Pill = { top: number; bottom: number; lead: "top" | "bottom"; first: boolean };

/* Kelompok menu premium. Menu yang tidak ada di daftar ini
   otomatis masuk kelompok "Menu". Urutan kelompok mengikuti
   urutan kemunculan pertama di daftar menu tiap peran. */
const KELOMPOK: Record<string, string> = {
  Dashboard: "Utama",
  "Dashboard BK": "Utama",
  "Data Siswa": "Data Master",
  "Data Guru": "Data Master",
  "Wali Kelas": "Data Master",
  Piket: "Operasional",
  "Buku Tamu": "Operasional",
  "Absen Finger": "Operasional",
  Ujian: "Operasional",
  "Rapor ASTS": "Operasional",
  "Absensi Harian": "Bimbingan Konseling",
  BK: "Layanan",
  Pelanggaran: "Bimbingan Konseling",
  "Layanan BK": "Bimbingan Konseling",
  "Riwayat Siswa": "Bimbingan Konseling",
  "Dokumen BK": "Bimbingan Konseling",
  Persuratan: "Persuratan",
  "e-Sarpras": "Operasional",
  "Nomor & Klasifikasi": "Persuratan",
};

function kelompokkan(items: readonly Item[]) {
  const urutan: string[] = [];
  const isi = new Map<string, Item[]>();
  for (const item of items) {
    const label = KELOMPOK[item[0]] ?? "Menu";
    if (!isi.has(label)) {
      isi.set(label, []);
      urutan.push(label);
    }
    isi.get(label)!.push(item);
  }
  return urutan.map((label) => ({ label, items: isi.get(label)! }));
}

export default function SideNav({ items, active, onSelect, collapsed = false, onPrefetch }: { items: readonly Item[]; active: string; onSelect: (name: string) => void; collapsed?: boolean; onPrefetch?: (name: string) => void }) {
  const box = useRef<HTMLElement>(null);
  const prev = useRef<{ top: number; bottom: number } | null>(null);
  const [pill, setPill] = useState<Pill | null>(null);

  useLayoutEffect(() => {
    function ukur(animasi: boolean) {
      const nav = box.current;
      const el = nav?.querySelector<HTMLElement>('[aria-current="page"]');
      if (!nav || !el) return setPill(null);
      const top = el.offsetTop;
      const bottom = nav.offsetHeight - (el.offsetTop + el.offsetHeight);
      const before = prev.current;
      prev.current = { top, bottom };
      setPill({ top, bottom, lead: !before || top > before.top ? "bottom" : "top", first: !animasi || !before });
    }
    ukur(true);
    const resize = () => ukur(false);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [active, items.length, collapsed]);

  const trail = pill?.lead === "bottom" ? "top" : "bottom";
  const groups = kelompokkan(items);

  return (
    <nav ref={box}>
      {pill && (
        <span
          className="navPill"
          aria-hidden="true"
          style={{
            top: pill.top,
            bottom: pill.bottom,
            transition: pill.first
              ? "none"
              : `${pill.lead} 360ms cubic-bezier(0.215, 0.61, 0.355, 1), ${trail} 550ms cubic-bezier(0.65, 0, 0.35, 1)`,
          }}
        />
      )}
      {groups.map((g) => (
        <div className="navGroup" key={g.label}>
          <p className="navSection" aria-hidden="true">
            {g.label}
          </p>
          {g.items.map(([n, I]) => (
            <button key={n} className={active === n ? "nav active" : "nav"} aria-current={active === n ? "page" : undefined} aria-label={collapsed ? n : undefined} title={collapsed ? n : undefined} onClick={() => onSelect(n)} onMouseEnter={() => onPrefetch?.(n)} onFocus={() => onPrefetch?.(n)}>
              <span className="navIcon" aria-hidden="true">
                <I size={19} strokeWidth={1.75} />
              </span>
              <span className="navLabel">{sc(n)}</span>
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}
