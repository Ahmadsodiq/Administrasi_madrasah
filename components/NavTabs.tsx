"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { sc } from "../lib/teks";

type Item = string | { key: string; label: string };
type Pill = { left: number; right: number; lead: "left" | "right"; first: boolean };

// Tab dengan indikator kuning yang meregang (sama seperti menu utama).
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
  const box = useRef<HTMLDivElement>(null);
  const prev = useRef<{ left: number; right: number } | null>(null);
  const [pill, setPill] = useState<Pill | null>(null);

  useLayoutEffect(() => {
    function ukur(animasi: boolean) {
      const el = box.current;
      const tab = el?.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!el || !tab) return setPill(null);
      const left = tab.offsetLeft;
      const right = el.clientWidth - (tab.offsetLeft + tab.offsetWidth);
      const before = prev.current;
      prev.current = { left, right };
      setPill({ left, right, lead: !before || left > before.left ? "right" : "left", first: !animasi || !before });
      if (animasi) tab.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
    }
    ukur(true);
    const resize = () => ukur(false);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [value, tabs.length]);

  const trail = pill?.lead === "right" ? "left" : "right";

  return (
    <div className="navTabs">
      <div role="tablist" aria-label={label} className="arc-tabs" ref={box}>
        {pill && (
          <span
            className="tabPill"
            aria-hidden="true"
            style={{
              left: pill.left,
              right: pill.right,
              transition: pill.first
                ? "none"
                : `${pill.lead} 340ms cubic-bezier(0.215, 0.61, 0.355, 1), ${trail} 520ms cubic-bezier(0.65, 0, 0.35, 1)`,
            }}
          />
        )}
        {tabs.map((t) => {
          const key = typeof t === "string" ? t : t.key;
          const text = typeof t === "string" ? t : t.label;
          const on = key === value;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={on}
              data-state={on ? "active" : "inactive"}
              className="arc-tab"
              onClick={() => onChange(key)}
            >
              {sc(text)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
