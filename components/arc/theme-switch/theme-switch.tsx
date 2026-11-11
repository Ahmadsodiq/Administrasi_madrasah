"use client";
import * as React from "react";
import { Moon, Sun } from "lucide-react";

export type Theme = "light" | "dark";
export type ThemeSwitchVariant = "reveal" | "eclipse" | "split" | "rise";

type Props = {
  theme: Theme;
  onThemeChange: (next: Theme, variant: ThemeSwitchVariant, trigger: HTMLElement) => void;
  variant?: ThemeSwitchVariant;
  label?: string;
  iconOnly?: boolean;
};

export function ThemeSwitch({ theme, onThemeChange, variant = "reveal", label, iconOnly = false }: Props) {
  const dark = theme === "dark";
  const name = label ?? (dark ? "Ganti ke mode terang" : "Ganti ke mode gelap");
  return (
    <button
      type="button"
      className={["arc-btn", "arc-btn-secondary", "arc-btn-md", iconOnly ? "arc-icon" : ""].join(" ")}
      aria-pressed={dark}
      aria-label={name}
      onClick={(e) => onThemeChange(dark ? "light" : "dark", variant, e.currentTarget)}
    >
      {dark ? <Moon size={18} strokeWidth={1.75} aria-hidden="true" /> : <Sun size={18} strokeWidth={1.75} aria-hidden="true" />}
      {!iconOnly && (dark ? "Mode gelap" : "Mode terang")}
    </button>
  );
}
