"use client";

import { Alert } from "./arc/alert/alert";
import { nadaPesan } from "../lib/teks";

// Pesan hasil aksi (berhasil / gagal) sebagai Alert Arc; tutup dengan tombol dismiss.
export default function Notice({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  if (!message) return null;
  const tone = nadaPesan(message);
  if (tone === "success")
    return (
      <div className="noticeSukses" role="status">
        <svg className="cekSukses" viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r="35" />
          <path d="M25 41 L36 52 L56 29" />
        </svg>
        <span style={{ flex: 1 }}>{message}</span>
        <button type="button" className="iconBtn" onClick={onDismiss} aria-label="Tutup pesan">×</button>
      </div>
    );
  return <Alert tone={tone} title={message} onDismiss={onDismiss} />;
}
