"use client";
import { useId } from "react";

/**
 * Ustoz's presence: the Mahorat star-flower, glazed like Rishton porcelain.
 * It breathes slowly when idle, glows while it speaks and sends out one soft ripple per spoken word.
 * Pure SVG and CSS (transform and opacity only), so it costs almost nothing to draw.
 * Motion stops entirely under prefers-reduced-motion (see .ustoz in globals.css).
 */
export function UstozMark({
  talking = false,
  beat = 0,
  size = "md",
  className = "",
}: {
  /** true while a line is being spoken or read */
  talking?: boolean;
  /** changes on every spoken word; each change sends one ripple */
  beat?: number;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const big = [0, 90, 180, 270];
  const small = [45, 135, 225, 315];
  return (
    <div className={`ustoz ustoz-${size}${talking ? " talking" : ""} ${className}`} aria-hidden="true">
      <span className="ustoz-glow" />
      {talking && <span key={beat} className="ustoz-ripple" />}
      <svg className="ustoz-svg" viewBox="-64 -64 128 128">
        <defs>
          <radialGradient id={`${id}p`} cx="0.36" cy="0.3" r="0.78">
            {/* the plate's glaze: classes let dark mode use a deeper glaze (see .ustoz .pl* in globals.css) */}
            <stop className="pl0" offset="0" stopColor="#ffffff" />
            <stop className="pl1" offset="0.55" stopColor="#f3f5fb" />
            <stop className="pl2" offset="1" stopColor="#dfe4f1" />
          </radialGradient>
          <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4a63e0" />
            <stop offset="0.55" stopColor="#2a44c4" />
            <stop offset="1" stopColor="#18288a" />
          </linearGradient>
          <linearGradient id={`${id}t`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3fc6c1" />
            <stop offset="1" stopColor="#0a6e6c" />
          </linearGradient>
          <radialGradient id={`${id}s`} cx="0.38" cy="0.32" r="0.8">
            <stop offset="0" stopColor="#ffe1a0" />
            <stop offset="0.6" stopColor="#edb23a" />
            <stop offset="1" stopColor="#b9821a" />
          </radialGradient>
        </defs>
        {/* the porcelain plate */}
        <circle r="60" fill={`url(#${id}p)`} />
        <circle r="59.4" fill="none" stroke="#1b2d8f" strokeOpacity=".14" strokeWidth="1.2" />
        <circle r="53" fill="none" stroke="#2a44c4" strokeOpacity=".18" strokeWidth=".8" />
        {/* the hand-painted dotted border turns very slowly */}
        <g className="ustoz-ring">
          <circle r="48" fill="none" stroke={`url(#${id}t)`} strokeWidth="1.6" strokeDasharray="0.1 5.03" strokeLinecap="round" />
        </g>
        <g className="ustoz-petals">
          {small.map((a) => (
            <path key={a} transform={`rotate(${a})`} d="M0-37c5 8 5.6 15 0 23-5.6-8-5-15 0-23Z" fill={`url(#${id}t)`} opacity=".92" />
          ))}
          {big.map((a) => (
            <g key={a} transform={`rotate(${a})`}>
              <path d="M0-45c9.5 12 10.5 23 0 36-10.5-13-9.5-24 0-36Z" fill={`url(#${id}c)`} />
              <path d="M0-39c3.6 6.4 4 12.6 0 19.6" fill="none" stroke="#ffffff" strokeOpacity=".35" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          ))}
          <circle className="pl-core" r="11" fill="#f6f7fb" />
          <circle r="11" fill="none" stroke="#1b2d8f" strokeOpacity=".2" strokeWidth=".8" />
          <circle className="ustoz-core" r="6.6" fill={`url(#${id}s)`} />
        </g>
        {/* glaze highlight */}
        <ellipse className="pl-hi" cx="-20" cy="-30" rx="24" ry="11" transform="rotate(-32 -20 -30)" fill="#ffffff" opacity=".42" />
      </svg>
    </div>
  );
}
