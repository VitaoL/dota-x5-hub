import { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion, useInView } from "@/lib/fx";

export interface CountUpProps {
  value: number;
  decimals?: number;
  /** ms */
  duration?: number;
  format?: (n: number) => string;
  className?: string;
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

export function CountUp({ value, decimals = 0, duration = 900, format, className }: CountUpProps) {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref);
  const [shown, setShown] = useState(reduced ? value : 0);
  const shownRef = useRef(shown);
  shownRef.current = shown;

  useEffect(() => {
    if (reduced) {
      setShown(value);
      return;
    }
    if (!inView) return;
    const from = shownRef.current;
    if (from === value) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / Math.max(1, duration));
      setShown(from + (value - from) * easeOut(t));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, inView, reduced, duration]);

  const fmt = (n: number) => (format ? format(n) : n.toFixed(decimals));
  if (reduced) return <span className={className}>{fmt(value)}</span>;
  return (
    <span ref={ref} className={className}>
      <span aria-hidden>{fmt(shown)}</span>
      <span className="sr-only">{fmt(value)}</span>
    </span>
  );
}
