import * as React from "react";

type Props = { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode };

export function EmptyState({ icon, title, description, action }: Props) {
  return (
    <div className="arc-empty">
      {icon && <span className="arc-empty-icon">{icon}</span>}
      <b>{title}</b>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}
