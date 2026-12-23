/** Rishton rosette: four cobalt petals around a saffron centre. */
export function BrandMark({ className = "mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="#2A44C4" />
      <g fill="#F6F7FB">
        <path d="M16 4.5c2.6 4 2.6 6.6 0 10.2-2.6-3.6-2.6-6.2 0-10.2Z" />
        <path d="M16 27.5c2.6-4 2.6-6.6 0-10.2-2.6 3.6-2.6 6.2 0 10.2Z" />
        <path d="M4.5 16c4-2.6 6.6-2.6 10.2 0-3.6 2.6-6.2 2.6-10.2 0Z" />
        <path d="M27.5 16c-4-2.6-6.6-2.6-10.2 0 3.6 2.6 6.2 2.6 10.2 0Z" />
      </g>
      <circle cx="16" cy="16" r="2.6" fill="#EDB23A" />
      <circle cx="16" cy="16" r="13.2" fill="none" stroke="#14A3A1" strokeWidth="1" strokeDasharray="1.6 2.2" />
    </svg>
  );
}
