"use client";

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
      <div className="tabs">
        {tabs.map((t) => (
          <button key={t.key} className={t.key === tab ? "tab on" : "tab"} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "arsip" && <Persuratan />}
      {tpl && <SuratTemplate key={tpl.key} template={tpl} />}
    </>
  );
}
