"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./Icon";

export function DoneButton({ lessonId, done, label, doneLabel }: { lessonId: string; done: boolean; label: string; doneLabel: string }) {
  const [isDone, setDone] = useState(done);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <button
      className={`btn ${isDone ? "dn" : "pri"}`}
      disabled={busy || isDone}
      onClick={async () => {
        setBusy(true);
        const res = await fetch("/api/progress", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lessonId }) });
        setBusy(false);
        if (res.ok) {
          setDone(true);
          router.refresh();
        }
      }}
    >
      {isDone ? (
        <>
          <Icon name="check" size={18} />
          {doneLabel}
        </>
      ) : (
        label
      )}
    </button>
  );
}
