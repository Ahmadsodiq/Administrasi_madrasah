"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { ComponentType } from "react";
import { sc } from "../lib/teks";

type Item = readonly [string, ComponentType<any>];
type Pill = { top: number; bottom: number; lead: "top" | "bottom"; first: boolean };

export default function SideNav({ items, active, onSelect }: { items: readonly Item[]; active: string; onSelect: (name: string) => void }) {
  const box = useRef<HTMLElement>(null);
  const prev = useRef<{ top: number; bottom: number } | null>(null);
  const [pill, setPill] = useState<Pill | null>(null);

  useLayoutEffect(() => {
    function ukur(animasi: boolean) {
      const nav = box.current;
      const el = nav?.querySelector<HTMLElement>('[aria-current="page"]');
      if (!nav || !el) return setPill(null);
      const top = el.offsetTop;
      const bottom = nav.offsetHeight - (el.offsetTop + el.offsetHeight);
      const before = prev.current;
      prev.current = { top, bottom };
      setPill({ top, bottom, lead: !before || top > before.top ? "bottom" : "top", first: !animasi || !before });
    }
    ukur(true);
    const resize = () => ukur(false);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [active, items.length]);

  const trail = pill?.lead === "bottom" ? "top" : "bottom";

  return (
    <nav ref={box}>
      {pill && (
        <span
          className="navPill"
          aria-hidden="true"
          style={{
            top: pill.top,
            bottom: pill.bottom,
            transition: pill.first
              ? "none"
              : `${pill.lead} 360ms cubic-bezier(0.215, 0.61, 0.355, 1), ${trail} 550ms cubic-bezier(0.65, 0, 0.35, 1)`,
          }}
        />
      )}
      {items.map(([n, I]) => (
        <button key={n} className={active === n ? "nav active" : "nav"} aria-current={active === n ? "page" : undefined} onClick={() => onSelect(n)}>
          <I size={20} strokeWidth={1.75} aria-hidden="true" />
          <span>{sc(n)}</span>
        </button>
      ))}
    </nav>
  );
}
