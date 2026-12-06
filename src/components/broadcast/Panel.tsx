import { forwardRef, type ElementType, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { usePointerLight } from "@/lib/fx";

export type PanelTone = "default" | "gold" | "radiant" | "dire";
export type PanelEdge = "radiant" | "dire" | "gold";
export type PanelChamfer = "sm" | "md" | "lg" | "none";

export interface PanelProps extends HTMLAttributes<HTMLElement> {
  as?: "div" | "section" | "article" | "a";
  tone?: PanelTone;
  /** Faixa de 3px na lateral esquerda, na cor do time. */
  edge?: PanelEdge;
  chamfer?: PanelChamfer;
  /** Luz dourada que segue o mouse (só mouse de verdade, sem movimento reduzido). */
  light?: boolean;
  href?: string;
  target?: string;
  rel?: string;
  children?: ReactNode;
}

const TONE: Record<PanelTone, string> = {
  default: "",
  gold: "panel-gold",
  radiant: "panel-radiant",
  dire: "panel-dire",
};
const CHAMFER: Record<PanelChamfer, string> = {
  sm: "chamfer-sm",
  md: "chamfer",
  lg: "chamfer-lg",
  none: "",
};
const EDGE: Record<PanelEdge, string> = {
  radiant: "bg-radiant",
  dire: "bg-dire",
  gold: "bg-gold",
};

export const Panel = forwardRef<HTMLElement, PanelProps>(function Panel(
  { as = "div", tone = "default", edge, chamfer = "md", light = false, className, children, ...rest },
  ref,
) {
  const lightRef = usePointerLight<HTMLElement>();
  const Tag = as as ElementType;
  const setRef = (node: HTMLElement | null) => {
    if (light) lightRef(node);
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };
  return (
    <Tag
      ref={setRef}
      className={cn("panel", TONE[tone], CHAMFER[chamfer], light && "pointer-light", className)}
      {...rest}
    >
      {edge && (
        <span aria-hidden className={cn("absolute inset-y-0 left-0 z-[1] w-[3px]", EDGE[edge])} />
      )}
      {children}
    </Tag>
  );
});
