"use client";

import { Alert } from "./arc/alert/alert";
import { nadaPesan } from "../lib/teks";

// Pesan hasil aksi (berhasil / gagal) sebagai Alert Arc; tutup dengan tombol dismiss.
export default function Notice({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  if (!message) return null;
  return <Alert tone={nadaPesan(message)} title={message} onDismiss={onDismiss} />;
}
