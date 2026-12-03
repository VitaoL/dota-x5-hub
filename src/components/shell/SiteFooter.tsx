import { SEASON } from "@/config";

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-border">
      <div className="rule-gold" aria-hidden />
      <div className="shell flex flex-col gap-1 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-ceremonial font-bold uppercase tracking-wider text-foreground">X5 da Galera</span> ·{" "}
          {SEASON}
        </p>
        <p>
          Dados de partida pela{" "}
          <a href="https://www.opendota.com" target="_blank" rel="noreferrer" className="text-gold underline-offset-2 hover:underline">
            OpenDota
          </a>
          . GG WP.
        </p>
      </div>
    </footer>
  );
}
