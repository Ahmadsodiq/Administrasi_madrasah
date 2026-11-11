"use client";
import * as React from "react";

const Ctx = React.createContext<{ value: string; set: (v: string) => void }>({ value: "", set: () => {} });

export function Tabs({ value, onValueChange, className, children }: { value: string; onValueChange: (v: string) => void; className?: string; children: React.ReactNode }) {
  return (
    <Ctx.Provider value={{ value, set: onValueChange }}>
      <div className={className}>{children}</div>
    </Ctx.Provider>
  );
}

export function TabsList({ children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div role="tablist" className="arc-tabs" {...rest}>
      {children}
    </div>
  );
}

export function TabsTrigger({ value, children }: { value: string; children: React.ReactNode }) {
  const c = React.useContext(Ctx);
  const on = c.value === value;
  return (
    <button type="button" role="tab" aria-selected={on} data-state={on ? "active" : "inactive"} className="arc-tab" onClick={() => c.set(value)}>
      {children}
    </button>
  );
}
