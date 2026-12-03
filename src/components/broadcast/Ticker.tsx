import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePageVisible, usePrefersReducedMotion } from "@/lib/fx";
import { cn } from "@/lib/utils";

export interface TickerItem {
  id: string;
  content: ReactNode;
}

export interface TickerProps {
  items: TickerItem[];
  label?: ReactNode;
  /** px por segundo */
  speed?: number;
  className?: string;
}

function Row({ items, hidden }: { items: TickerItem[]; hidden?: boolean }) {
  return (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
      {items.map((it) => (
        <li key={it.id} className="flex shrink-0 items-center whitespace-nowrap px-6 text-sm text-foreground">
          {it.content}
          <span aria-hidden className="ml-12 h-1.5 w-1.5 rotate-45 bg-gold-deep" />
        </li>
      ))}
    </ul>
  );
}

export function Ticker({ items, label, speed = 40, className }: TickerProps) {
  const reduced = usePrefersReducedMotion();
  const visible = usePageVisible();
  const rowRef = useRef<HTMLDivElement>(null);
  const [duration, setDuration] = useState(30);
  const [hold, setHold] = useState(false);

  useEffect(() => {
    const el = rowRef.current;
    if (!el || reduced) return;
    const measure = () => {
      const w = el.scrollWidth;
      if (w > 0) setDuration(Math.max(8, w / Math.max(1, speed)));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [items, speed, reduced]);

  if (items.length === 0) return null;

  const frame = cn("flex items-stretch overflow-hidden border-y border-line-strong bg-card", className);
  const tag = label ? (
    <div className="relative z-[1] flex shrink-0 items-center bg-card pl-3 pr-2 label-caps text-gold">{label}</div>
  ) : null;

  if (reduced) {
    return (
      <div className={frame}>
        {tag}
        <ul className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-1 px-3 py-2 text-sm text-foreground">
          {items.slice(0, 3).map((it) => (
            <li key={it.id}>{it.content}</li>
          ))}
        </ul>
      </div>
    );
  }

  const paused = hold || !visible;
  return (
    <div
      className={frame}
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={() => setHold(false)}
    >
      {tag}
      <div className="relative min-w-0 flex-1 overflow-hidden py-2">
        <div
          className="flex w-max"
          style={{
            animationName: "marquee",
            animationDuration: `${duration}s`,
            animationTimingFunction: "linear",
            animationIterationCount: "infinite",
            animationPlayState: paused ? "paused" : "running",
          }}
        >
          <div ref={rowRef} className="flex shrink-0">
            <Row items={items} />
          </div>
          <Row items={items} hidden />
        </div>
      </div>
    </div>
  );
}
