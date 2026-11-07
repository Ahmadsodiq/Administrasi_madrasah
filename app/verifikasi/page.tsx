"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { NAMA_MADRASAH } from "../../lib/identitas";

const tgl = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" }) : "-";

function Isi() {
  const q = useSearchParams();
  const tipe = q.get("t") === "siswa" ? "siswa" : "surat";
  const kode = q.get("k") || "";
  const [state, setState] = useState<"loading" | "ok" | "tidak" | "error">("loading");
  const [d, setD] = useState<any>(null);

  useEffect(() => {
    if (!/^[0-9a-f-]{36}$/i.test(kode)) return setState("tidak");
    supabase()
      .rpc("verifikasi_dokumen", { p_tipe: tipe, p_kode: kode })
      .then(({ data, error }: any) => {
        if (error) return setState("error");
        if (!data) return setState("tidak");
        setD(data);
        setState("ok");
      });
  }, [tipe, kode]);

  const baris: [string, string][] =
    !d
      ? []
      : d.tipe === "siswa"
        ? [["Dokumen", "Buku Induk Siswa"], ["Nama", d.nama], ["NIS", d.nis || "-"], ["NISN", d.nisn || "-"]]
        : [
            ["Jenis", d.jenis || "-"],
            ["Nomor", d.nomor_surat || "-"],
            ["Tanggal", tgl(d.tanggal)],
            ["Perihal", d.perihal || "-"],
            ["Pihak", d.pihak || "-"],
            ["Status", d.status || "-"],
          ];

  return (
    <main style={{ maxWidth: 520, margin: "40px auto", padding: "0 16px", fontFamily: "Arial, sans-serif" }}>
      <h2 style={{ marginBottom: 4 }}>Verifikasi Dokumen</h2>
      <p style={{ marginTop: 0, color: "#555" }}>{NAMA_MADRASAH}</p>
      {state === "loading" && <p>Memeriksa dokumen…</p>}
      {state === "tidak" && (
        <div style={{ background: "#fdecea", border: "1px solid #e57373", borderRadius: 8, padding: 14 }}>
          <b>Dokumen TIDAK ditemukan.</b> Kode tidak terdaftar di arsip madrasah.
        </div>
      )}
      {state === "error" && (
        <div style={{ background: "#fff8e1", border: "1px solid #f0c040", borderRadius: 8, padding: 14 }}>
          Gagal memeriksa. Coba lagi beberapa saat.
        </div>
      )}
      {state === "ok" && (
        <>
          <div style={{ background: "#e8f5e9", border: "1px solid #66bb6a", borderRadius: 8, padding: 14, marginBottom: 14 }}>
            <b>✔ Dokumen TERDAFTAR</b> di arsip madrasah.
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              {baris.map(([k, v]) => (
                <tr key={k}>
                  <td style={{ padding: "6px 8px", borderBottom: "1px solid #ddd", width: 110, color: "#555" }}>{k}</td>
                  <td style={{ padding: "6px 8px", borderBottom: "1px solid #ddd" }}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{ fontSize: 13, color: "#666" }}>Cocokkan data di atas dengan dokumen fisik yang Anda pegang.</p>
        </>
      )}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Isi />
    </Suspense>
  );
}
