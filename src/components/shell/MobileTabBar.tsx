import { cn } from "@/lib/utils";
import { NAV } from "./nav";

/** Barra fixa de navegação no celular. Sólida (sem blur) e abaixo do tour (z-50). */
export function MobileTabBar({ route }: { route: string }) {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line-strong bg-background/95 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-5">
        {NAV.map((n) => {
          const active = n.match(route);
          return (
            <li key={n.href} className="min-w-0">
              <a
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-16 min-w-11 flex-col items-center justify-center gap-1 px-1 font-display text-[0.8125rem] font-bold uppercase tracking-wider outline-offset-[-3px]",
                  active ? "text-gold" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {active && <span aria-hidden className="absolute inset-x-3 top-0 h-0.5 bg-gold" />}
                <n.icon aria-hidden className="size-5 shrink-0" />
                <span className="max-w-full truncate">{n.label}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
