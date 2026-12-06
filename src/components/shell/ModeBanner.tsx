import { Tag } from "@/components/broadcast";

/** Faixa fina sob o cabeçalho avisando que os dados não são os do grupo. */
export function ModeBanner({ mode }: { mode: "supabase" | "local" | "demo" }) {
  if (mode === "supabase") return null;
  return (
    <div className="border-t border-border bg-secondary/90">
      <p className="shell flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-xs text-foreground/90">
        {mode === "demo" ? (
          <>
            <Tag tone="live">Demo</Tag>
            <span className="min-w-0">Dados de demonstração: partidas inventadas pra testar o visual.</span>
          </>
        ) : (
          <>
            <Tag tone="gold">Local</Tag>
            <span className="min-w-0">
              Modo local: os dados ficam só neste navegador. Configure o Supabase no <code>.env</code> pra valer pra todo
              mundo.
            </span>
          </>
        )}
      </p>
    </div>
  );
}
