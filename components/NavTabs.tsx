"use client";

import { Tabs, TabsList, TabsTrigger } from "./arc/tabs/tabs";
import { sc } from "../lib/teks";

type Item = string | { key: string; label: string };

// Tab Arc untuk berpindah antar panel. Isi panel dirender oleh halaman pemanggil.
export default function NavTabs({
  tabs,
  value,
  onChange,
  label = "Bagian halaman",
}: {
  tabs: readonly Item[];
  value: string;
  onChange: (v: string) => void;
  label?: string;
}) {
  return (
    <Tabs value={value} onValueChange={onChange} className="navTabs">
      <TabsList aria-label={label}>
        {tabs.map((t) => {
          const key = typeof t === "string" ? t : t.key;
          const text = typeof t === "string" ? t : t.label;
          return (
            <TabsTrigger key={key} value={key}>
              {sc(text)}
            </TabsTrigger>
          );
        })}
      </TabsList>
    </Tabs>
  );
}
