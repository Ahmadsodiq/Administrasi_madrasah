import * as React from "react";

type Props = { lines?: number; label?: string };

export function Skeleton({ lines = 3, label = "Memuat" }: Props) {
  return (
    <div className="arc-skel" role="status" aria-label={label}>
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} style={{ width: `${100 - (i % 3) * 12}%` }} />
      ))}
    </div>
  );
}
