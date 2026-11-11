"use client";
import * as React from "react";

type Props = React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; description?: string };

export const Textarea = React.forwardRef<HTMLTextAreaElement, Props>(function Textarea({ label, description, className, id, ...rest }, ref) {
  const auto = React.useId();
  const fid = id ?? auto;
  return (
    <div className={["arc-field", className].filter(Boolean).join(" ")}>
      <label htmlFor={fid}>{label}</label>
      <textarea ref={ref} id={fid} {...rest} />
      {description && <p>{description}</p>}
    </div>
  );
});
