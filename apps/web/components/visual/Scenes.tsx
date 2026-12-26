import { Cow, CowShading, GrassBlades, Hen, PaperRoll } from './art';

const svg = 'w-full h-full';

/** Close-up dairy parlour: milking-shed interior with a cow, milk can and steel pipework. */
export function DairyScene() {
  return (
    <svg className={svg} viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Illustration of a clean dairy shed with a cow and milk cans">
      <defs>
        <linearGradient id="ds-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f3efe4" /><stop offset="1" stopColor="#d9d2bd" /></linearGradient>
        <linearGradient id="ds-steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#9aa5ae" /><stop offset=".45" stopColor="#f2f5f7" /><stop offset="1" stopColor="#8a959e" /></linearGradient>
      </defs>
      <CowShading id="dc" />
      <rect width="800" height="500" fill="url(#ds-wall)" />
      <rect y="360" width="800" height="140" fill="#8e8a7e" /><rect y="360" width="800" height="8" fill="#6f6b60" />
      <g stroke="url(#ds-steel)" strokeWidth="9" fill="none" strokeLinecap="round"><path d="M0 120 H800" /><path d="M120 120 V220" /><path d="M690 120 V250" /></g>
      <g opacity=".5"><rect x="520" y="40" width="200" height="120" fill="#cfe6f2" /><path d="M620 40 V160 M520 100 H720" stroke="#fff" strokeWidth="5" /></g>
      <Cow id="dc" x={150} y={250} scale={1.7} delay={0.4} />
      <g transform="translate(600 300)"><ellipse cx="42" cy="132" rx="52" ry="8" fill="#000" opacity=".2" />
        <path d="M6 30 H78 L70 130 H14Z" fill="url(#ds-steel)" /><rect x="0" y="22" width="84" height="14" rx="6" fill="#dde3e8" /><rect x="26" y="8" width="32" height="16" rx="4" fill="#b9c2c9" /></g>
      <g transform="translate(690 380)"><path d="M0 20 H56 L50 90 H6Z" fill="url(#ds-steel)" /><rect x="-4" y="14" width="64" height="12" rx="5" fill="#dde3e8" /></g>
    </svg>
  );
}

export function PoultryScene() {
  return (
    <svg className={svg} viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Illustration of a modern poultry house with hens and nesting boxes">
      <defs><linearGradient id="ps-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#eaf3ea" /><stop offset="1" stopColor="#cfe0cf" /></linearGradient></defs>
      <rect width="800" height="500" fill="url(#ps-bg)" />
      <path d="M0 150 L400 40 L800 150Z" fill="#3b4c5c" /><path d="M0 150 L400 40 L800 150 L780 150 L400 62 L20 150Z" fill="#53687b" />
      <rect y="150" width="800" height="230" fill="#f5f1e6" />
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${70 + i * 230} 190)`}>
          <rect width="190" height="74" rx="6" fill="#b88b52" /><rect x="8" y="8" width="174" height="58" rx="4" fill="#7d5a30" />
          <path d="M20 66 V30 M62 66 V30 M104 66 V30 M146 66 V30" stroke="#d8b479" strokeWidth="4" opacity=".7" />
        </g>
      ))}
      <rect y="380" width="800" height="120" fill="#cdbd94" />
      <g fill="#b6a477" opacity=".6">{Array.from({ length: 28 }, (_, i) => <ellipse key={i} cx={20 + i * 29} cy={400 + (i % 5) * 18} rx="9" ry="2" />)}</g>
      <Hen x={90} y={344} scale={1.6} delay={0.1} />
      <Hen x={300} y={360} scale={1.9} delay={0.9} flip />
      <Hen x={520} y={338} scale={1.5} delay={1.6} />
      <Hen x={650} y={372} scale={1.7} delay={2.3} flip />
    </svg>
  );
}

export function PaperScene() {
  return (
    <svg className={svg} viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Illustration of a paper mill with a production machine, paper rolls and a warehouse">
      <defs>
        <linearGradient id="paper-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".7" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#6b5a36" stopOpacity=".28" /></linearGradient>
        <linearGradient id="pp-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dfe6ee" /><stop offset="1" stopColor="#bcc7d3" /></linearGradient>
        <linearGradient id="pp-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7f8d9b" /><stop offset=".5" stopColor="#c5ced7" /><stop offset="1" stopColor="#6b7886" /></linearGradient>
      </defs>
      <rect width="800" height="500" fill="url(#pp-bg)" />
      <g fill="#a9b6c3" opacity=".6">{[0, 1, 2, 3, 4].map((i) => <rect key={i} x={30 + i * 160} y="40" width="110" height="26" rx="3" />)}</g>
      <rect y="400" width="800" height="100" fill="#7c8793" />
      <g transform="translate(60 200)">
        <rect width="420" height="170" rx="8" fill="#26394d" />
        <rect x="10" y="12" width="400" height="14" fill="url(#pp-steel)" />
        {[0, 1, 2, 3].map((i) => (
          <g key={i} transform={`translate(${52 + i * 96} 96)`}>
            <circle r="38" fill="url(#pp-steel)" stroke="#44586d" strokeWidth="4" />
            <g className="hr-spin"><circle r="26" fill="none" stroke="#e7edf2" strokeWidth="3" strokeDasharray="10 8" /></g>
            <circle r="7" fill="#26394d" />
          </g>
        ))}
        <rect x="0" y="150" width="420" height="20" fill="#18283a" />
      </g>
      <rect x="40" y="310" width="470" height="14" fill="#f7f4ea" opacity=".95" />
      <PaperRoll x={540} y={250} r={64} w={110} />
      <PaperRoll x={650} y={282} r={46} w={84} tone="#f1ece0" />
      <PaperRoll x={560} y={352} r={36} w={70} tone="#f6f2e8" />
      <PaperRoll x={650} y={366} r={30} w={60} />
    </svg>
  );
}
