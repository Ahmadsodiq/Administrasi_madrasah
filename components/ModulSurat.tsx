"use client";

import NavTabs from "./NavTabs";
import { useState } from "react";
import Persuratan from "./Persuratan";
import SuratTemplate from "./SuratTemplate";
import { TEMPLATES } from "../lib/templateSurat";

const tabs = [{ key: "arsip", label: "Arsip Surat" }, ...TEMPLATES.map((t) => ({ key: t.key, label: t.label }))];

export default function ModulSurat() {
  const [tab, setTab] = useState("arsip");
  const tpl = TEMPLATES.find((t) => t.key === tab);

  return (
    <>
      <NavTabs tabs={tabs} value={tab} onChange={setTab} />

      {tab === "arsip" && <Persuratan />}
      {tpl && <SuratTemplate key={tpl.key} template={tpl} />}
    </>
  );
}
