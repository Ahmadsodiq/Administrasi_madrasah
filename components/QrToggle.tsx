"use client";

import { useEffect, useState } from "react";
import { QrCode } from "lucide-react";
import { getQrAktif, setQrAktif } from "../lib/qrPref";

// Saklar "Cetak dengan QR code". Berlaku untuk semua cetakan (surat & Buku Induk).
export default function QrToggle({ onChange }: { onChange?: (v: boolean) => void }) {
  const [on, setOn] = useState(true);
  useEffect(() => setOn(getQrAktif()), []);
  return (
    <label className="qrToggle" title="Sertakan QR code pada hasil cetak" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 14 }}>
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => {
          setOn(e.target.checked);
          setQrAktif(e.target.checked);
          onChange?.(e.target.checked);
        }}
      />
      <QrCode size={16} /> Pakai QR
    </label>
  );
}
