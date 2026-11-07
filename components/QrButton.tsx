"use client";

import { useMemo, useState } from "react";
import { QrCode, X, Printer } from "lucide-react";
import { qrSvg } from "../lib/qr";
import { cetakLabelQr } from "../lib/cetak";

// Tombol kecil di daftar arsip: menampilkan QR berisi data dokumen + cetak label untuk ditempel di berkas.
export default function QrButton({ isi, judul, keterangan }: { isi: string; judul: string; keterangan?: string }) {
  const [open, setOpen] = useState(false);
  const svg = useMemo(() => (open ? qrSvg(isi, "240px") : ""), [open, isi]);

  return (
    <>
      <button className="editBtn" title="QR Code dokumen" onClick={() => setOpen(true)}>
        <QrCode size={15} />
      </button>
      {open && (
        <div className="modalShade" onMouseDown={() => setOpen(false)}>
          <div className="studentModal" style={{ maxWidth: 460 }} onMouseDown={(e) => e.stopPropagation()}>
            <div className="modalTitle">
              <div>
                <p className="eyebrow">QR CODE DOKUMEN</p>
                <h3>{judul}</h3>
              </div>
              <button className="iconBtn" onClick={() => setOpen(false)}>
                <X />
              </button>
            </div>
            <div style={{ display: "flex", justifyContent: "center", background: "#fff", borderRadius: 8, padding: 8 }} dangerouslySetInnerHTML={{ __html: svg }} />
            <p className="eyebrow" style={{ marginTop: 14 }}>ISI QR (hasil pindai)</p>
            <pre className="preview">{isi}</pre>
            <div className="actions">
              <button className="secondary" onClick={() => setOpen(false)}>
                Tutup
              </button>
              <button className="primary" onClick={() => cetakLabelQr(isi, judul, keterangan)}>
                <Printer size={16} />
                Cetak Label QR
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
