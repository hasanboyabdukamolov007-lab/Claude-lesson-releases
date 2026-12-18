"use client";
import { useState } from "react";
import { Tutor3D } from "./Tutor3D";
import { createTutorControl } from "./control";

/** The 3D tutor without a lesson attached: it waves, breathes and follows the pointer. */
export function TutorStatic({ label, className }: { label: string; className?: string }) {
  const [control] = useState(createTutorControl);
  return <Tutor3D control={control} label={label} className={className} />;
}
