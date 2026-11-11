"use client";
import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

const Ctx = React.createContext<(o: boolean) => void>(() => {});

export function Dialog({ open, onOpenChange, children }: { open: boolean; onOpenChange: (o: boolean) => void; children: React.ReactNode }) {
  if (!open) return null;
  return <Ctx.Provider value={onOpenChange}>{children}</Ctx.Provider>;
}

export function DialogClose({ asChild, children }: { asChild?: boolean; children: React.ReactElement<any> }) {
  const close = React.useContext(Ctx);
  if (asChild)
    return React.cloneElement(children, {
      onClick: (e: any) => {
        children.props.onClick?.(e);
        close(false);
      },
    });
  return <button onClick={() => close(false)}>{children}</button>;
}

export function DialogContent({ title, description, children, style }: { title: string; description?: string; children: React.ReactNode; style?: React.CSSProperties }) {
  const close = React.useContext(Ctx);
  const ref = React.useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  React.useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    ref.current?.querySelector<HTMLElement>("input,select,textarea,button")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus?.();
    };
  }, [close, mounted]);
  if (!mounted) return null;
  return createPortal(
    <div className="arc-overlay" onMouseDown={(e) => e.target === e.currentTarget && close(false)}>
      <div className="arc-dialog" role="dialog" aria-modal="true" aria-label={title} ref={ref} style={style}>
        <header>
          <div>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button type="button" aria-label="Tutup" onClick={() => close(false)}>
            <X size={18} strokeWidth={1.75} />
          </button>
        </header>
        <div className="arc-dialog-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
