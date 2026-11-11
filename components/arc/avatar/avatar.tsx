import * as React from "react";

type Props = React.HTMLAttributes<HTMLSpanElement> & { name: string; src?: string; size?: "sm" | "md" | "lg" | "xl" };

export function Avatar({ name, src, size = "md", className, ...rest }: Props) {
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  return (
    <span role="img" aria-label={name} className={["arc-avatar", `arc-avatar-${size}`, className].filter(Boolean).join(" ")} {...rest}>
      {src ? <img src={src} alt="" /> : ini}
    </span>
  );
}
