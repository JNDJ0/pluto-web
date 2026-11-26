const P: Record<string, string> = {
  moradia: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
  mercado: '<path d="M3 4h2l2.4 10.2a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 8H6.2"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
  transporte: '<rect x="5" y="4" width="14" height="13" rx="3"/><path d="M5 11h14M8 20v-3M16 20v-3"/>',
  saude: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  educacao: '<path d="M4 5h5a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4z"/><path d="M20 5h-5a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h6z"/>',
  comer: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 1-3 3.5-3 6.5V13h3v8"/>',
  lazer: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
  compras: '<path d="M3 12V4h8l9 9-8 8z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
  assin: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 21v-5h-5"/>',
  outros: '<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>',
  renda: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
  transferencia: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
  home: '<path d="M4 11l8-7 8 7v9h-5v-6h-6v6H4z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  pie: '<path d="M11 3.1A9 9 0 1 0 20.9 13H11z"/><path d="M14 3.3A9 9 0 0 1 20.7 10H14z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  bank: '<path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  chevL: '<path d="M15 6l-6 6 6 6"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 21v-5h-5"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
};

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: P[name] ?? "" }}
    />
  );
}

/**
 * The "Órbita" mark: an aqua planet, a ring that passes behind it at the top and in front at the
 * bottom, and a coral coin riding the ring. `size` is the height; `ring` should contrast with the
 * background (dark on light surfaces, light on dark ones). The "$" only shows where it's legible.
 */
export function Logo({ size = 30, ring = "var(--ink)" }: { size?: number; ring?: string }) {
  const cx = 22.8, cy = 16.7, rx = 21.7, ry = 5.6;
  const orbit = { fill: "none", stroke: ring, strokeWidth: 2.4, strokeLinecap: "round" as const };
  return (
    <svg width={(size * 47) / 32} height={size} viewBox="0 0 47 32" aria-hidden="true">
      <g transform={`rotate(-20 ${cx} ${cy})`}>
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} {...orbit} />
      </g>
      <circle cx="23.1" cy="16.3" r="13.1" fill="#6fe3ec" />
      <g transform={`rotate(-20 ${cx} ${cy})`}>
        <path d={`M${cx - rx} ${cy} A${rx} ${ry} 0 0 0 ${cx + rx} ${cy}`} {...orbit} />
      </g>
      <circle cx="41.1" cy="7.6" r="4.8" fill="#ff8a5b" />
      {size >= 40 && (
        <>
          <circle cx="41.1" cy="7.6" r="3.7" fill="none" stroke="#e0693c" strokeWidth=".6" />
          <text x="41.1" y="9.5" textAnchor="middle" fontSize="5.4" fontWeight="800" fill="#0b1426" fontFamily="var(--display)">$</text>
        </>
      )}
    </svg>
  );
}
