"use client";
import * as React from "react";

type Props = { label: string; value: number; suffix?: string; context: string; change?: string };

export function MetricCard({ label, value, suffix, context, change }: Props) {
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || value === 0) return setN(value);
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 700);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <article className="arc-metric">
      <span>{label}</span>
      {change && <em>{change}</em>}
      <strong>
        {n.toLocaleString("id-ID")}
        {suffix}
      </strong>
      <small>{context}</small>
    </article>
  );
}
