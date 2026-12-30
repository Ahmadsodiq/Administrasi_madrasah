"use client";

import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { supabase } from "../lib/supabase";

const db = supabase();

type Hasil = { label: string; sub: string; ke: string };

// Pencarian global header: menu langsung dari daftar peran, siswa/guru
// dicari ke server dengan jeda ketik (debounce) dan kolom seperlunya,
// supaya sinyal lemah tidak dibebani query tiap ketikan.
export default function CariGlobal({
  menu,
  bolehData,
  keBagian,
}: {
  menu: readonly string[];
  bolehData: boolean;
  keBagian: (menu: string) => void;
}) {
  const [q, setQ] = useState("");
  const [hasil, setHasil] = useState<Hasil[]>([]);
  const [buka, setBuka] = useState(false);
  const kotak = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tutup = (e: MouseEvent) => {
      if (!kotak.current?.contains(e.target as Node)) setBuka(false);
    };
    document.addEventListener("mousedown", tutup);
    return () => document.removeEventListener("mousedown", tutup);
  }, []);

  useEffect(() => {
    const kata = q.trim();
    if (kata.length < 2) {
      setHasil([]);
      return;
    }
    const menuCocok: Hasil[] = menu
      .filter((m) => m.toLowerCase().includes(kata.toLowerCase()))
      .map((m) => ({ label: m, sub: "Menu", ke: m }));
    setHasil(menuCocok);
    if (!bolehData) return;
    let batal = false;
    const t = setTimeout(async () => {
      const pola = `%${kata.replace(/[%_]/g, "")}%`;
      const [siswa, guru] = await Promise.all([
        db.from("siswa").select("id,nama_lengkap,nis,kelas(nama_kelas)").ilike("nama_lengkap", pola).limit(5),
        db.from("gtk").select("id,nama_lengkap,jabatan").ilike("nama_lengkap", pola).limit(5),
      ]);
      if (batal) return;
      const dariData: Hasil[] = [
        ...((siswa.data ?? []) as any[]).map((s) => ({
          label: s.nama_lengkap,
          sub: `Siswa${s.kelas?.nama_kelas ? " · " + s.kelas.nama_kelas : ""}${s.nis ? " · NIS " + s.nis : ""}`,
          ke: "Data Siswa",
        })),
        ...((guru.data ?? []) as any[]).map((g) => ({
          label: g.nama_lengkap,
          sub: `Guru${g.jabatan ? " · " + g.jabatan : ""}`,
          ke: "Data Guru",
        })),
      ];
      setHasil([...menuCocok, ...dariData]);
    }, 350);
    return () => {
      batal = true;
      clearTimeout(t);
    };
  }, [q, menu, bolehData]);

  return (
    <div className="cariGlobal" ref={kotak}>
      <Search size={18} aria-hidden="true" />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setBuka(true);
        }}
        onFocus={() => setBuka(true)}
        placeholder="Cari siswa, guru, menu…"
        aria-label="Cari siswa, guru, atau menu"
        autoComplete="off"
      />
      {buka && q.trim().length >= 2 && (
        <div className="cariHasil" role="listbox" aria-label="Hasil pencarian">
          {hasil.length === 0 && <p className="muted" style={{ padding: "8px 10px", margin: 0 }}>Tidak ditemukan. Coba kata lain.</p>}
          {hasil.map((h, i) => (
            <button
              key={h.ke + h.label + i}
              type="button"
              onClick={() => {
                keBagian(h.ke);
                setBuka(false);
                setQ("");
              }}
            >
              <span>
                {h.label}
                <small>{h.sub}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
