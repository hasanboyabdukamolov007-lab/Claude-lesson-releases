/** Mahorat's own line icons: 24px grid, 1.8 stroke, round joins. Decorative unless a label is given. */
const P: Record<string, React.ReactNode> = {
  tutor: (
    <>
      <path d="M7 6.5 8.5 3h7L17 6.5" />
      <rect x="5" y="6.5" width="14" height="10" rx="5" />
      <path d="M9.5 11v1M14.5 11v1M8 20.5c1-2 2.5-3 4-3s3 1 4 3" />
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
