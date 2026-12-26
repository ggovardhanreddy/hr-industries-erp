'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Fades and lifts its children into view once. Content is fully visible without JavaScript or with reduced motion. */
export function Reveal({ children, delay = 0, className = '', as: Tag = 'div' }: { children: ReactNode; delay?: number; className?: string; as?: 'div' | 'section' | 'li' }) {
  const ref = useRef<HTMLDivElement>(null);
  const [armed, setArmed] = useState(false);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (reduced() || !('IntersectionObserver' in window)) return;
    setArmed(true);
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const style = { '--d': `${delay}ms` } as CSSProperties;
  const T = Tag as any;
  return <T ref={ref} style={style} className={`${armed ? 'reveal' : ''} ${shown ? 'in' : ''} ${className}`}>{children}</T>;
}

/** Animated number that counts up when scrolled into view. Shows the final value immediately with reduced motion. */
export function Counter({ value, suffix = '', duration = 1400 }: { value: number; suffix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(reduced() ? value : 0);
  useEffect(() => {
    if (reduced()) { setN(value); return; }
    const el = ref.current; if (!el) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => { const p = Math.min(1, (t - t0) / duration); setN(Math.round(value * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(tick); };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value, duration]);
  return <span ref={ref}>{n.toLocaleString('en-IN')}{suffix}</span>;
}

/** Moves its children slower than the page scroll. `strength` is pixels of travel per 1000px scrolled. Disabled for reduced motion. */
export function Parallax({ children, strength = 60, className = '' }: { children: ReactNode; strength?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reduced()) return;
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const el = ref.current; if (el) el.style.transform = `translate3d(0, ${Math.min(window.scrollY, 1400) * strength / 1000}px, 0)`; }); };
    window.addEventListener('scroll', on, { passive: true });
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, [strength]);
  return <div ref={ref} className={`will-change-transform ${className}`}>{children}</div>;
}
