"use client";

import { useState } from "react";
import DataSiswa from "./DataSiswa";
import BukuInduk from "./BukuInduk";

const tabs = ["Data Siswa", "Buku Induk"];

export default function ModulSiswa() {
  const [tab, setTab] = useState(tabs[0]);

  return (
    <>
      <div className="tabs">
        {tabs.map((t) => (
          <button key={t} className={t === tab ? "tab on" : "tab"} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {tab === "Data Siswa" && <DataSiswa />}
      {tab === "Buku Induk" && <BukuInduk />}
    </>
  );
}
