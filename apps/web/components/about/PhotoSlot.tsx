import Image from 'next/image';

/** Shows a configured photograph, or a neutral placeholder until the real one is added (see lib/aboutContent.ts). */
export function PhotoSlot({ src, alt, label, variant = 'scene', className = '', priority = false }: {
  src: string | null; alt: string; label: string; variant?: 'portrait' | 'scene'; className?: string; priority?: boolean;
}) {
  if (src) {
    return <Image src={src} alt={alt} fill sizes="(min-width: 1024px) 40vw, 100vw" priority={priority} className={`object-cover ${className}`} />;
  }
  return (
    <div role="img" aria-label={`${label} placeholder`} className={`absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-[#1a3858] to-[#0f2035] text-white/40 ${className}`}>
      {variant === 'portrait' ? (
        <svg viewBox="0 0 120 140" className="w-1/3 max-w-[140px] mb-3" fill="currentColor" aria-hidden="true">
          <circle cx="60" cy="42" r="26" /><path d="M10 140c0-30 22-50 50-50s50 20 50 50z" />
        </svg>
      ) : (
        <svg viewBox="0 0 120 80" className="w-1/4 max-w-[96px] mb-3" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
          <rect x="6" y="10" width="108" height="64" rx="6" /><circle cx="38" cy="34" r="8" /><path d="M6 64l30-22 22 16 18-12 38 22" />
        </svg>
      )}
      <span className="text-xs tracking-widest uppercase">{label}</span>
      <span className="text-[11px] mt-1 text-white/30">Photograph to be added</span>
    </div>
  );
}
