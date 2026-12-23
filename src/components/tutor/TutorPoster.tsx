/** A flat portrait of Ustoz: shown while the 3D model loads, and on devices without WebGL. */
export function TutorPoster() {
  return (
    <svg className="tutor-poster" viewBox="0 0 300 330" aria-hidden="true">
      <ellipse cx="150" cy="306" rx="118" ry="18" fill="#1b2d8f" opacity=".12" />
      <ellipse cx="150" cy="296" rx="112" ry="20" fill="#f4f6fc" stroke="#1b2d8f" strokeWidth="5" />
      <ellipse cx="150" cy="296" rx="70" ry="11" fill="none" stroke="#14a3a1" strokeWidth="4" strokeDasharray="10 7" />
      <rect x="92" y="170" width="116" height="122" rx="58" fill="#2a44c4" />
      <rect x="92" y="214" width="116" height="9" fill="#14a3a1" />
      <circle cx="150" cy="218" r="7" fill="#edb23a" />
      <rect x="66" y="186" width="22" height="70" rx="11" fill="#1b2d8f" transform="rotate(10 77 186)" />
      <rect x="212" y="186" width="22" height="70" rx="11" fill="#1b2d8f" transform="rotate(-10 223 186)" />
      <circle cx="74" cy="256" r="12" fill="#f4f6fc" />
      <circle cx="226" cy="256" r="12" fill="#f4f6fc" />
      <ellipse cx="150" cy="128" rx="70" ry="62" fill="#f4f6fc" />
      <rect x="96" y="100" width="108" height="64" rx="30" fill="#101830" />
      <rect x="118" y="120" width="12" height="18" rx="6" fill="#5ff2e6" />
      <rect x="170" y="120" width="12" height="18" rx="6" fill="#5ff2e6" />
      <rect x="138" y="148" width="24" height="7" rx="3.5" fill="#ffd27a" />
      <path d="M92 76 L106 44 H194 L208 76 Z" fill="#141a2e" />
      <path d="M124 70c10-8 12-18 6-24-6 6-8 15-6 24Z M176 70c-10-8-12-18-6-24 6 6 8 15 6 24Z" fill="#f4f6fc" />
      <rect x="92" y="72" width="116" height="5" fill="#f4f6fc" />
    </svg>
  );
}
