import { HelpCircle, Shield } from "lucide-react";
import { Tag } from "@/components/broadcast";
import { SEASON } from "@/config";
import { cn } from "@/lib/utils";
import { ModeBanner } from "./ModeBanner";
import { NAV } from "./nav";

interface Props {
  route: string;
  mode: "supabase" | "local" | "demo";
  isAdmin: boolean;
  hasSession: boolean;
  onOpenTour: () => void;
}

export function accountLabel(mode: Props["mode"], isAdmin: boolean, hasSession: boolean) {
  if (mode === "demo") return "Demo";
  if (mode === "local") return "Local";
  if (hasSession) return isAdmin ? "Organizador" : "Conta";
  return "Entrar";
}

export function SiteHeader({ route, mode, isAdmin, hasSession, onOpenTour }: Props) {
  const label = accountLabel(mode, isAdmin, hasSession);
  const highlighted = label === "Entrar";
  return (
    <header className="sticky top-0 z-30 border-b border-line-strong bg-background/95">
      <div className="shell flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <a
            href="#/"
            className="tap inline-flex shrink-0 items-center gap-2 font-ceremonial text-base font-extrabold uppercase tracking-wider text-foreground sm:text-lg"
          >
            <Shield aria-hidden className="size-5 shrink-0 text-gold" />
            X5 da Galera
          </a>
          <Tag tone="gold" className="hidden min-[400px]:inline-flex">
            {SEASON}
          </Tag>
        </div>

        <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => {
            const active = n.match(route);
            return (
              <a
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "tap relative inline-flex items-center px-3 font-display text-base font-bold uppercase tracking-wider hover:text-gold",
                  active ? "text-gold" : "text-foreground/90",
                )}
              >
                {n.label}
                {active && <span aria-hidden className="absolute inset-x-3 bottom-1 h-0.5 bg-gold" />}
              </a>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          <a
            href="#/entrar"
            className={cn(
              "tap chamfer-sm inline-flex items-center justify-center px-3.5 font-display text-sm font-bold uppercase tracking-wider",
              highlighted
                ? "bg-primary text-primary-foreground hover:bg-accent"
                : "border border-gold-deep bg-secondary text-gold hover:bg-card",
            )}
          >
            {label}
          </a>
          <button
            type="button"
            onClick={onOpenTour}
            className="tap chamfer-sm inline-flex cursor-pointer items-center justify-center gap-1.5 bg-secondary px-3 font-display text-sm font-bold uppercase tracking-wider text-gold hover:bg-card"
          >
            <HelpCircle aria-hidden className="size-4" />
            <span className="sr-only min-[480px]:not-sr-only">Dúvida</span>
          </button>
        </div>
      </div>
      <ModeBanner mode={mode} />
    </header>
  );
}
