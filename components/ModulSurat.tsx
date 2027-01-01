"use client";

import { useEffect, useMemo, useState } from "react";
import { Archive, Search } from "lucide-react";
import Persuratan from "./Persuratan";
import SuratTemplate from "./SuratTemplate";
import { TEMPLATES, type Template } from "../lib/templateSurat";

// Kelompok template untuk chip kategori (2027-01-01): diturunkan dari
// nama template supaya template baru otomatis masuk kelompoknya.
function kelompok(t: Template): string {
  const s = (t.label + " " + t.perihal).toLowerCase();
  if (t.kategori === "BK") return "BK";
  if (/keterangan|ket\.|aktif|lulus|mutasi|pindah/.test(s)) return "Keterangan";
  if (/izin|dispensasi/.test(s)) return "Izin";
  if (/tugas|panitia|keputusan|sk /.test(s)) return "Tugas & Keputusan";
  if (/undangan/.test(s)) return "Undangan";
  return "Lainnya";
}

export default function ModulSurat() {
  const [tab, setTab] = useState("arsip");
  const [cari, setCari] = useState("");
  const [kat, setKat] = useState("Semua");
  const [terakhir, setTerakhir] = useState<string[]>([]);
  const tpl = TEMPLATES.find((t) => t.key === tab);

  useEffect(() => {
    try { setTerakhir(JSON.parse(localStorage.getItem("am-template-terakhir") || "[]")); } catch {}
  }, []);

  const pilih = (key: string) => {
    setTab(key);
    if (key !== "arsip") {
      setTerakhir((lama) => {
        const baru = [key, ...lama.filter((k) => k !== key)].slice(0, 4);
        try { localStorage.setItem("am-template-terakhir", JSON.stringify(baru)); } catch {}
        return baru;
      });
    }
  };

  const kategori = useMemo(
    () => ["Semua", ...Array.from(new Set(TEMPLATES.map(kelompok)))],
    [],
  );
  const hasil = TEMPLATES.filter(
    (t) =>
      (kat === "Semua" || kelompok(t) === kat) &&
      (t.label + " " + t.perihal).toLowerCase().includes(cari.toLowerCase()),
  );
  const kartuTerakhir = terakhir
    .map((k) => TEMPLATES.find((t) => t.key === k))
    .filter((t): t is Template => Boolean(t));

  const kartu = (t: Template) => (
    <button key={t.key} className={tab === t.key ? "tplKartu on" : "tplKartu"} onClick={() => pilih(t.key)}>
      <b>{t.label}</b>
      <small>{t.perihal}</small>
      <span className="tplKat">{kelompok(t)}</span>
    </button>
  );

  return (
    <>
      <div className="tplPilih">
        <div className="tplBar">
          <label className="tplCari">
            <Search size={17} aria-hidden="true" />
            <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari template… mis. izin, tugas, keterangan" />
          </label>
          <button className={tab === "arsip" ? "tplArsip on" : "tplArsip"} onClick={() => pilih("arsip")}>
            <Archive size={16} aria-hidden="true" /> Arsip Surat
          </button>
        </div>
        <div className="tplChips" role="tablist" aria-label="Kategori template">
          {kategori.map((k) => (
            <button key={k} className={kat === k ? "chip on" : "chip"} onClick={() => setKat(k)}>{k}</button>
          ))}
        </div>
        {kartuTerakhir.length > 0 && !cari && kat === "Semua" && (
          <>
            <div className="tplSec">TERAKHIR DIPAKAI</div>
            <div className="tplGrid">{kartuTerakhir.map(kartu)}</div>
          </>
        )}
        <div className="tplSec">SEMUA TEMPLATE</div>
        <div className="tplGrid">
          {hasil.length ? hasil.map(kartu) : <div className="tplKosong">Template tidak ditemukan. Coba kata lain.</div>}
        </div>
      </div>

      {tab === "arsip" && <Persuratan />}
      {tpl && <SuratTemplate key={tpl.key} template={tpl} />}
    </>
  );
}
