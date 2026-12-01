"use client";

import NavTabs from "./NavTabs";
import { useEffect, useState } from "react";
import Persuratan from "./Persuratan";
import SuratTemplate from "./SuratTemplate";
import { TEMPLATES } from "../lib/templateSurat";

const tabs = [{ key: "arsip", label: "Arsip Surat" }, ...TEMPLATES.map((t) => ({ key: t.key, label: t.label }))];

export default function ModulSurat() {
  const [tab, setTab] = useState("arsip");
  const tpl = TEMPLATES.find((t) => t.key === tab);

  // Keep-alive: arsip surat yang sudah dibuka tetap terpasang, daftarnya
  // tidak di-fetch ulang saat pindah ke template lalu kembali.
  const [dikunjungi, setDikunjungi] = useState<string[]>(["arsip"]);
  useEffect(() => {
    if (tab === "arsip") setDikunjungi((d) => (d.includes("arsip") ? d : [...d, "arsip"]));
  }, [tab]);

  return (
    <>
      <NavTabs tabs={tabs} value={tab} onChange={setTab} />

      {dikunjungi.includes("arsip") && (
        <div style={{ display: tab === "arsip" ? undefined : "none" }}>
          <Persuratan />
        </div>
      )}
      {tpl && <SuratTemplate key={tpl.key} template={tpl} />}
    </>
  );
}
