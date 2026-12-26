/* Original vector illustrations for HR INDUSTIES. No third-party artwork. Pure SVG so it scales, stays sharp and costs almost nothing to load. */

export function CowShading({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fbfaf6" /><stop offset=".6" stopColor="#e6e1d6" /><stop offset="1" stopColor="#bdb6a6" />
      </linearGradient>
      <linearGradient id={`${id}-spot`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b2f28" /><stop offset="1" stopColor="#1f1814" /></linearGradient>
      <radialGradient id={`${id}-shadow`} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#0a2412" stopOpacity=".55" /><stop offset="1" stopColor="#0a2412" stopOpacity="0" /></radialGradient>
    </defs>
  );
}

/** A Holstein-style cow, side view, facing right. 220 x 150 units. Head animates gently (grazing/idle). */
export function Cow({ id, x = 0, y = 0, scale = 1, flip = false, delay = 0 }: { id: string; x?: number; y?: number; scale?: number; flip?: boolean; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale}) translate(${flip ? -220 : 0} 0)`}>
      <ellipse cx="108" cy="146" rx="92" ry="9" fill={`url(#${id}-shadow)`} />
      {/* far legs */}
      <rect x="60" y="92" width="13" height="50" rx="5" fill="#cfc9bb" /><rect x="148" y="92" width="13" height="50" rx="5" fill="#cfc9bb" />
      {/* tail */}
      <path d="M26 56 C14 64 14 92 20 110" stroke="#2a211b" strokeWidth="4" fill="none" strokeLinecap="round" />
      <ellipse cx="20" cy="112" rx="4" ry="8" fill="#2a211b" />
      {/* body */}
      <path d="M26 58 C26 36 60 28 112 28 C164 28 184 38 184 62 C184 92 170 104 150 104 L52 104 C34 104 26 84 26 58Z" fill={`url(#${id}-body)`} />
      <path d="M38 98 C70 108 140 110 176 92" stroke="#a79f8c" strokeWidth="2" fill="none" opacity=".55" />
      {/* spots */}
      <path d="M58 36 C80 28 100 34 96 52 C92 66 66 68 58 56Z" fill={`url(#${id}-spot)`} />
      <path d="M128 34 C150 30 172 40 168 58 C162 70 138 64 130 52Z" fill={`url(#${id}-spot)`} />
      <path d="M96 78 C112 72 128 80 124 94 C118 102 100 100 96 92Z" fill={`url(#${id}-spot)`} />
      {/* udder */}
      <path d="M62 102 C62 118 78 120 84 108 L82 102Z" fill="#e8b9a8" />
      {/* near legs */}
      <rect x="44" y="94" width="15" height="50" rx="5" fill="#ece7dc" /><rect x="40" y="136" width="21" height="9" rx="3" fill="#2a211b" />
      <rect x="160" y="94" width="15" height="50" rx="5" fill="#ece7dc" /><rect x="156" y="136" width="21" height="9" rx="3" fill="#2a211b" />
      {/* head (idle motion) */}
      <g className="hr-idle" style={{ animationDelay: `${delay}s` }}>
        <path d="M176 44 C196 40 212 52 216 70 C218 82 206 88 192 86 C180 84 172 70 172 56Z" fill={`url(#${id}-body)`} />
        <path d="M200 66 C212 68 216 78 208 86 C198 90 190 82 194 70Z" fill="#e7b7a7" />
        <ellipse cx="206" cy="76" rx="2" ry="2.6" fill="#7a4a40" />
        <path d="M178 40 C186 34 196 34 200 42 C192 48 184 48 178 40Z" fill={`url(#${id}-spot)`} />
        <ellipse cx="190" cy="56" rx="3.2" ry="3.6" fill="#17100c" /><circle cx="191" cy="55" r="1" fill="#fff" />
        <path d="M172 48 C160 40 156 52 168 56Z" fill="#cfa99a" />
      </g>
    </g>
  );
}

export function GrassBlades({ y, count, color, seed = 1, height = 46 }: { y: number; count: number; color: string; seed?: number; height?: number }) {
  const blades = Array.from({ length: count }, (_, i) => {
    const r = Math.abs(Math.sin(i * 12.9898 + seed * 78.233)) ; const r2 = Math.abs(Math.sin(i * 4.1414 + seed));
    return { x: (i / count) * 1600 + r * 20, h: height * (0.5 + r2 * 0.9), d: (r * 4).toFixed(2) };
  });
  return (
    <g fill={color}>
      {blades.map((b, i) => (
        <path key={i} className="hr-sway" style={{ animationDelay: `-${b.d}s`, animationDuration: `${4 + (i % 5)}s` }} d={`M${b.x} ${y} q3 -${b.h * 0.6} 1 -${b.h} q6 ${b.h * 0.5} 6 ${b.h}Z`} />
      ))}
    </g>
  );
}

export function Hen({ x, y, scale = 1, delay = 0, flip = false }: { x: number; y: number; scale?: number; delay?: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`}>
      <ellipse cx="30" cy="62" rx="26" ry="4" fill="#000" opacity=".18" />
      <g className="hr-idle" style={{ animationDelay: `${delay}s` }}>
        <path d="M6 30 C4 16 18 10 30 12 C46 14 56 28 52 42 C48 54 22 58 12 48 C8 44 6 38 6 30Z" fill="#f4ede0" />
        <path d="M6 30 C-4 24 -6 14 2 10 C6 18 10 22 14 24Z" fill="#d8c9ae" />
        <path d="M30 20 C44 20 52 30 48 40 C38 44 26 38 30 20Z" fill="#e6d7b8" />
        <circle cx="52" cy="26" r="9" fill="#f7f1e6" /><path d="M48 15 C50 9 54 9 55 14 C57 10 61 11 59 17Z" fill="#c0392b" />
        <path d="M60 26 L68 29 L60 31Z" fill="#e8a317" /><circle cx="54" cy="25" r="1.6" fill="#1a1a1a" /><path d="M54 33 C56 40 60 38 58 33Z" fill="#c0392b" />
        <path d="M24 56 L24 66 M34 56 L34 66" stroke="#d99a1b" strokeWidth="2.4" strokeLinecap="round" />
      </g>
    </g>
  );
}

export function PaperRoll({ x, y, r = 38, w = 70, tone = '#f6f2e8' }: { x: number; y: number; r?: number; w?: number; tone?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={w / 2} cy={r * 2 + 4} rx={w / 2 + 4} ry="6" fill="#000" opacity=".16" />
      <rect x="0" y="0" width={w} height={r * 2} rx="6" fill={tone} />
      <rect x="0" y="0" width={w} height={r * 2} rx="6" fill="url(#paper-shade)" />
      <ellipse cx="0" cy={r} rx={r * 0.34} ry={r} fill="#ece4d0" stroke="#cdbf9d" />
      <ellipse cx="0" cy={r} rx={r * 0.1} ry={r * 0.34} fill="#8b6b3f" />
    </g>
  );
}
