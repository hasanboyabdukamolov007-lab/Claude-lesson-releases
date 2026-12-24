"use client";
import { Icon } from "./Icon";

export function PrintButton({ label }: { label: string }) {
  return (
    <button className="btn pri" onClick={() => window.print()}>
      <Icon name="print" size={18} />
      {label}
    </button>
  );
}
