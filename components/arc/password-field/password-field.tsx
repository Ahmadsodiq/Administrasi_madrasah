"use client";
import * as React from "react";
import { Eye, EyeOff } from "lucide-react";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: string;
  description?: string;
  messages?: Partial<{ showPassword: string; hidePassword: string }>;
};

export const PasswordField = React.forwardRef<HTMLInputElement, Props>(function PasswordField(
  { label, description, messages, className, id, ...rest },
  ref,
) {
  const [show, setShow] = React.useState(false);
  const auto = React.useId();
  const fid = id ?? auto;
  const t = { showPassword: "Tampilkan kata sandi", hidePassword: "Sembunyikan kata sandi", ...messages };
  return (
    <div className={["arc-field", className].filter(Boolean).join(" ")}>
      <label htmlFor={fid}>{label}</label>
      <div className="arc-pw">
        <input ref={ref} id={fid} type={show ? "text" : "password"} {...rest} />
        <button type="button" onClick={() => setShow(!show)} aria-pressed={show} aria-label={show ? t.hidePassword : t.showPassword}>
          {show ? <EyeOff size={18} strokeWidth={1.75} /> : <Eye size={18} strokeWidth={1.75} />}
        </button>
      </div>
      {description && <p>{description}</p>}
    </div>
  );
});
