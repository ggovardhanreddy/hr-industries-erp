import { Cow, CowShading, GrassBlades } from './art';
import { Parallax } from './motion';

const fill = 'absolute inset-0 w-full h-full';

/**
 * Layered sunrise dairy-farm scene (original vector art). Four depth layers; the nearer the layer, the further it
 * travels on scroll. Cows idle, grass sways. All motion stops with prefers-reduced-motion.
 */
export function FarmScene({ parallax = true, className = '' }: { parallax?: boolean; className?: string }) {
  const L = ({ s, children }: { s: number; children: React.ReactNode }) => parallax ? <Parallax strength={s} className="absolute inset-0">{children}</Parallax> : <div className="absolute inset-0">{children}</div>;
  return (
    <div className={`absolute inset-0 overflow-hidden ${className}`} aria-hidden="true">
      {/* sky */}
      <svg className={fill} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="fs-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#10243b" /><stop offset=".35" stopColor="#35557a" /><stop offset=".62" stopColor="#e9a66b" /><stop offset=".78" stopColor="#f6d7a0" /></linearGradient>
          <radialGradient id="fs-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#fff6d6" /><stop offset=".35" stopColor="#ffe3a0" stopOpacity=".85" /><stop offset="1" stopColor="#ffd08a" stopOpacity="0" /></radialGradient>
        </defs>
        <rect width="1600" height="900" fill="url(#fs-sky)" />
        <circle cx="1130" cy="520" r="260" fill="url(#fs-sun)" className="hr-rays" />
        <circle cx="1130" cy="540" r="46" fill="#fff4cf" />
        <g className="hr-drift" opacity=".55" fill="#fff"><ellipse cx="300" cy="230" rx="170" ry="26" opacity=".35" /><ellipse cx="420" cy="214" rx="110" ry="22" opacity=".4" /><ellipse cx="1180" cy="170" rx="190" ry="24" opacity=".3" /></g>
      </svg>
      {/* far hills + tree line */}
      <L s={18}>
        <svg className={fill} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
          <path d="M0 560 C220 500 420 520 640 548 C860 576 1060 500 1280 520 C1420 534 1520 556 1600 548 L1600 900 L0 900Z" fill="#5f8a63" opacity=".75" />
          <path d="M0 600 C180 566 380 580 560 600 C760 624 980 570 1200 590 C1380 606 1500 620 1600 604 L1600 900 L0 900Z" fill="#3f7347" />
          <g fill="#2c5a38">{Array.from({ length: 34 }, (_, i) => <ellipse key={i} cx={30 + i * 48 + (i % 3) * 7} cy={596 + (i % 4) * 4} rx={20 + (i % 3) * 6} ry={26 + (i % 4) * 5} />)}</g>
        </svg>
      </L>
      {/* mid: barn, fence */}
      <L s={36}>
        <svg className={fill} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
          <path d="M0 650 C260 612 520 640 800 650 C1080 660 1340 626 1600 650 L1600 900 L0 900Z" fill="#2f6b3c" />
          <g transform="translate(250 470)">
            <rect x="0" y="60" width="260" height="140" fill="#9c3a2c" />
            <path d="M-14 66 L130 -10 L274 66Z" fill="#5b2118" /><path d="M-14 66 L130 -10 L274 66 L260 66 L130 6 L-0 66Z" fill="#7a2c20" />
            <rect x="92" y="108" width="76" height="92" fill="#6b241a" /><path d="M92 108 L168 200 M168 108 L92 200" stroke="#f1e6cf" strokeWidth="5" /><rect x="92" y="108" width="76" height="92" fill="none" stroke="#f1e6cf" strokeWidth="5" />
            <rect x="108" y="64" width="44" height="30" fill="#f1e6cf" opacity=".9" />
            <rect x="262" y="96" width="70" height="104" fill="#bfc6cc" /><path d="M256 96 L297 62 L338 96Z" fill="#8d969e" />
            <rect x="270" y="110" width="54" height="90" rx="26" fill="#aeb7bf" />
          </g>
          <g stroke="#e8dcc2" strokeWidth="6" strokeLinecap="round" opacity=".9">
            <path d="M0 704 H1600 M0 734 H1600" />{Array.from({ length: 30 }, (_, i) => <path key={i} d={`M${i * 56 + 20} 690 V752`} />)}
          </g>
        </svg>
      </L>
      {/* near: cows + grass */}
      <L s={64}>
        <svg className={fill} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
          <CowShading id="fc" />
          <path d="M0 760 C300 730 620 760 900 750 C1200 740 1420 720 1600 744 L1600 900 L0 900Z" fill="#2a8a3a" />
          <Cow id="fc" x={170} y={640} scale={1.05} delay={0.2} />
          <Cow id="fc" x={620} y={668} scale={1.35} delay={1.1} flip />
          <Cow id="fc" x={1080} y={650} scale={1.15} delay={2.0} />
          <GrassBlades y={790} count={120} color="#1f7a30" seed={2} height={48} />
        </svg>
      </L>
      {/* foreground grass, gives depth */}
      <L s={110}>
        <svg className={fill} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
          <path d="M0 860 C400 836 900 850 1600 832 L1600 900 L0 900Z" fill="#14561f" />
          <GrassBlades y={870} count={90} color="#0f4a1a" seed={7} height={74} />
        </svg>
      </L>
      {/* readability */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0b1e33]/55 via-transparent to-[#0b1e33]/35" />
    </div>
  );
}
