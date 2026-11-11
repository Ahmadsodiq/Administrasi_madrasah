import * as React from "react";

type Props = React.HTMLAttributes<HTMLSpanElement> & { tone?: "neutral" | "success" | "warning" | "danger" | "info" };

export function Badge({ tone = "neutral", className, children, ...rest }: Props) {
  return (
    <span className={["arc-badge", `arc-badge-${tone}`, className].filter(Boolean).join(" ")} {...rest}>
      {children}
    </span>
  );
}
