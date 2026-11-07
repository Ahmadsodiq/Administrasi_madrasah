"use client";

import { useState } from "react";
import { CloudUpload, Loader2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { getGdriveConfig, kirimKeDrive, namaFileDokumen, suratKePdfBase64 } from "../lib/gdrive";
import type { SuratPrint } from "../lib/cetak";

const db = supabase();

// Tombol "Simpan ke Google Drive": membuat PDF surat, mengunggahnya, lalu menyimpan tautannya di arsip (kolom drive_url).
export default function DriveButton({
  row,
  jenisLabel,
  build,
  onDone,
}: {
  row: any;
  jenisLabel: string;
  build: () => SuratPrint;
  onDone?: (pesan: string) => void;
}) {
  const [busy, setBusy] = useState(false);

  async function klik() {
    setBusy(true);
    try {
      const cfg = await getGdriveConfig();
      if (!cfg) throw new Error("Google Drive belum diatur. Buka menu Nomor & Klasifikasi > tab Google Drive.");
      const { nama, folder } = await namaFileDokumen(row, jenisLabel);
      const data = await suratKePdfBase64(build());
      const hasil = await kirimKeDrive(cfg, { nama, folder, data, ganti: row.drive_url });
      const { error } = await db.from("surat").update({ drive_url: hasil.url }).eq("id", row.id);
      if (error) throw error;
      onDone?.(`Tersimpan di Google Drive: ${hasil.nama}`);
    } catch (e: any) {
      onDone?.("Gagal simpan ke Drive: " + (e?.message ?? e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <button className="editBtn" disabled={busy} onClick={klik} title={row.drive_url ? "Perbarui file di Google Drive" : "Simpan ke Google Drive"}>
      {busy ? <Loader2 size={15} className="spin" /> : <CloudUpload size={15} />}
    </button>
  );
}
