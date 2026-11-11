"use client";
import * as React from "react";
import { X } from "lucide-react";

type Props = { tone?: "info" | "success" | "warning" | "danger"; title?: string; children?: React.ReactNode; onDismiss?: () => void };

export function Alert({ tone = "info", title, children, onDismiss }: Props) {
  return (
    <div className={`arc-alert arc-alert-${tone}`} role={tone === "danger" ? "alert" : "status"}>
      <div>
        {title && <b>{title}</b>}
        {children && <p>{children}</p>}
      </div>
      {onDismiss && (
        <button type="button" aria-label="Tutup pesan" onClick={onDismiss}>
          <X size={16} strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
}
