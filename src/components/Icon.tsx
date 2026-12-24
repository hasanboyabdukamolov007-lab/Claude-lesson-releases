/** Mahorat's own line icons: 24px grid, 1.8 stroke, round joins. Decorative unless a label is given. */
const P: Record<string, React.ReactNode> = {
  // Ustoz's mark: the four-petal star-flower
  tutor: (
    <>
      <path d="M12 3.2c2 2.8 2 4.9 0 7.3-2-2.4-2-4.5 0-7.3ZM12 20.8c2-2.8 2-4.9 0-7.3-2 2.4-2 4.5 0 7.3ZM3.2 12c2.8-2 4.9-2 7.3 0-2.4 2-4.5 2-7.3 0ZM20.8 12c-2.8-2-4.9-2-7.3 0 2.4 2 4.5 2 7.3 0Z" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </>
  ),
  cc: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
      <path d="M10.5 10.3a2.2 2.2 0 1 0 0 3.4M17 10.3a2.2 2.2 0 1 0 0 3.4" />
    </>
  ),
  expand: <path d="M9 4.5H4.5V9M15 4.5h4.5V9M9 19.5H4.5V15M15 19.5h4.5V15" />,
  keys: (
    <>
      <rect x="2.5" y="7" width="8.5" height="10" rx="2" />
      <rect x="13" y="7" width="8.5" height="10" rx="2" />
      <path d="m7.8 10-2 2 2 2M15.7 10l2 2-2 2" />
    </>
  ),
  shield: <path d="M12 3.5 5.5 6v5.5c0 4 2.7 7.2 6.5 9 3.8-1.8 6.5-5 6.5-9V6z" />,
  card: (
    <>
      <rect x="3.5" y="6" width="17" height="12" rx="2" />
      <path d="M3.5 10h17M7 14.5h3" />
    </>
  ),
  out: <path d="M13.5 5.5h5v5M18.5 5.5 11 13M10 6.5H6.5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V14" />,
  award: (
    <>
      <circle cx="12" cy="9.5" r="5.5" />
      <path d="m8.8 14 -1.3 6.5 4.5-2.3 4.5 2.3-1.3-6.5" />
    </>
  ),
  print: (
    <>
      <path d="M7 9V4.5h10V9M7 16.5H5a1.5 1.5 0 0 1-1.5-1.5v-4.5A1.5 1.5 0 0 1 5 9h14a1.5 1.5 0 0 1 1.5 1.5V15a1.5 1.5 0 0 1-1.5 1.5h-2" />
      <rect x="7" y="13.5" width="10" height="6" rx="1" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  text: <path d="M5 6h14M5 10h14M5 14h10M5 18h7" />,
  up: <path d="m6 15 6-6 6 6" />,
  down: <path d="m6 9 6 6 6-6" />,
  dot: <circle cx="12" cy="12" r="3.5" />,
  download: <path d="M12 4v11M7 10.5 12 15.5l5-5M5 19.5h14" />,
  slides: (
    <>
      <rect x="3.5" y="5" width="17" height="11" rx="2" />
      <path d="M12 16v3.5M8.5 19.5h7" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r=".6" fill="currentColor" />
    </>
  ),
  left: <path d="M14.5 6 8.5 12l6 6" />,
  right: <path d="m9.5 6 6 6-6 6" />,
  play: <path d="M8 5.5v13l10-6.5z" />,
  pause: <path d="M8.5 5.5v13M15.5 5.5v13" />,
  replay: (
    <>
      <path d="M5 12a7 7 0 1 0 2.1-5" />
      <path d="M5 4.5V8h3.5" />
    </>
  ),
  sound: (
    <>
      <path d="M4.5 9.5h3l4-3.5v12l-4-3.5h-3z" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  mute: (
    <>
      <path d="M4.5 9.5h3l4-3.5v12l-4-3.5h-3z" />
      <path d="m15.5 9.5 5 5M20.5 9.5l-5 5" />
    </>
  ),
  send: <path d="M4.5 11.5 19.5 5l-6.5 15-2.2-6.3z" />,
  chat: <path d="M5 6.5h14v9H10l-4 3.5v-3.5H5z" />,
  check: <path d="m5.5 12.5 4 4 9-9.5" />,
  x: <path d="m7 7 10 10M17 7 7 17" />,
  bulb: (
    <>
      <path d="M9 17.5h6M10 20.5h4" />
      <path d="M8.2 14.2A6 6 0 1 1 15.8 14.2c-.8.7-1.3 1.6-1.3 2.6V17.5h-5v-.7c0-1-.5-1.9-1.3-2.6Z" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.4 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.4-3.5-8.5s1-5.9 3.5-8.5Z" />
    </>
  ),
  menu: <path d="M4.5 7h15M4.5 12h15M4.5 17h15" />,
  lock: (
    <>
      <rect x="5.5" y="10.5" width="13" height="9" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5.5 19.5c1.2-3.3 3.6-5 6.5-5s5.3 1.7 6.5 5" />
    </>
  ),
  spark: <path d="M12 3.5c.6 4.4 2.1 6.4 6.5 7.5-4.4 1.1-5.9 3.1-6.5 8-.6-4.9-2.1-6.9-6.5-8 4.4-1.1 5.9-3.1 6.5-7.5Z" />,
  key: (
    <>
      <circle cx="8" cy="15" r="3.5" />
      <path d="m10.5 12.5 8-8M15.5 7.5l2.5 2.5" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
      <path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" />
    </>
  ),
  code: <path d="m8.5 7.5-4.5 4.5 4.5 4.5M15.5 7.5l4.5 4.5-4.5 4.5M13.5 5l-3 14" />,
  terminal: (
    <>
      <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
      <path d="m7 9.5 3 2.5-3 2.5M12.5 15h4.5" />
    </>
  ),
  file: (
    <>
      <path d="M7 3.5h6.5l4 4V19a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5Z" />
      <path d="M13.5 3.5v4h4" />
    </>
  ),
  toc: <path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />,
  home: <path d="M4.5 11 12 4.5l7.5 6.5V19a1 1 0 0 1-1 1h-4v-5.5h-5V20h-4a1 1 0 0 1-1-1z" />,
  grade: (
    <>
      <path d="M6 4.5h9l3 3v12H6z" />
      <path d="m9 13 2 2 4-4.5" />
    </>
  ),
};

export function Icon({ name, label, size = 20 }: { name: keyof typeof P | string; label?: string; size?: number }) {
  return (
    <svg
      className="ic"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {P[name] ?? null}
    </svg>
  );
}
