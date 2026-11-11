"use client";
import * as React from "react";

type Props = React.InputHTMLAttributes<HTMLInputElement> & { label: string; description?: string };

export const Input = React.forwardRef<HTMLInputElement, Props>(function Input({ label, description, className, id, ...rest }, ref) {
  const auto = React.useId();
  const fid = id ?? auto;
  return (
    <div className={["arc-field", className].filter(Boolean).join(" ")}>
      <label htmlFor={fid}>{label}</label>
      <input ref={ref} id={fid} aria-describedby={description ? `${fid}-d` : undefined} {...rest} />
      {description && <p id={`${fid}-d`}>{description}</p>}
    </div>
  );
});
