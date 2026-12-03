import { useEffect, useRef, useState, type ReactNode } from "react";
import { m } from "motion/react";
import { usePrefersReducedMotion, useInView } from "@/lib/fx";

export interface RevealProps {
  as?: "div" | "section" | "li" | "article";
  /** segundos */
  delay?: number;
  y?: number;
  className?: string;
  children: ReactNode;
}

const MOTION = { div: m.div, section: m.section, li: m.li, article: m.article } as const;

/** Aparece (fade + sobe) quando entra na tela. Sem movimento/IO: children puros, visíveis. */
export function Reveal({ as = "div", delay = 0, y = 16, className, children }: RevealProps) {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref);
  const [forced, setForced] = useState(false);

  // Rede de segurança: se o observer nunca disparar, mostra mesmo assim.
  useEffect(() => {
    if (reduced) return;
    const id = window.setTimeout(() => setForced(true), 1200);
    return () => window.clearTimeout(id);
  }, [reduced]);

  const Plain = as;
  if (reduced) return <Plain className={className}>{children}</Plain>;

  const Comp = MOTION[as];
  return (
    <Comp
      ref={ref as never}
      className={className}
      initial={{ opacity: 0, y }}
      animate={inView || forced ? { opacity: 1, y: 0 } : { opacity: 0, y }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Comp>
  );
}
