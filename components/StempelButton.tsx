"use client";

import { useEffect, useState } from "react";
import { Stamp } from "lucide-react";
import { setStempel, stempelAktif } from "../lib/stempel";

// Tombol "Tambah stempel": bila aktif, hasil cetak / PDF surat ini memuat stempel dan tanda tangan kepala madrasah.
export default function StempelButton({ id }: { id: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(stempelAktif(id)), [id]);
  return (
    <button
      type="button"
      className="editBtn"
      aria-pressed={on}
      title={on ? "Stempel aktif (klik untuk menghapus)" : "Tambah stempel pada surat ini"}
      style={on ? { background: "var(--brand)", color: "#fff" } : undefined}
      onClick={() => {
        setStempel(id, !on);
        setOn(!on);
      }}
    >
      <Stamp size={15} />
    </button>
  );
}
