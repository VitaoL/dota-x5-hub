import { useEffect, useState } from "react";
import { HelpCircle, Swords } from "lucide-react";
import { Toaster } from "sonner";
import { ProductTour } from "@/components/product-tour";
import { SEASON } from "@/config";
import { useAuth, useX5Data } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { Home } from "@/pages/Home";
import { Login } from "@/pages/Login";
import { Matches } from "@/pages/Matches";
import { MatchView } from "@/pages/MatchView";
import { PlayerProfile } from "@/pages/PlayerProfile";
import { Players } from "@/pages/Players";
import { StartMatch } from "@/pages/StartMatch";

function useHashRoute() {
  const read = () => window.location.hash.replace(/^#/, "") || "/";
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => {
      setRoute(read());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}

const NAV = [
  { href: "#/jogar", label: "Iniciar partida", short: "Jogar", match: (r: string) => r === "/jogar" },
  { href: "#/jogadores", label: "Jogadores", match: (r: string) => r.startsWith("/jogador") },
  { href: "#/partidas", label: "Partidas", match: (r: string) => r.startsWith("/partida") },
];

export default function App() {
  const route = useHashRoute();
  const [tourOpen, setTourOpen] = useState(false);
  const { data, isLoading, error } = useX5Data();
  const { isAdmin, mode, session } = useAuth();

  let page: React.ReactNode;
  if (route === "/entrar") page = <Login />;
  else if (route === "/jogar") page = <StartMatch />;
  else if (isLoading) page = <p className="p-12 text-center text-muted-foreground">Carregando o X5…</p>;
  else if (error || !data)
    page = <p className="p-12 text-center text-dire">Não deu pra carregar os dados: {(error as Error)?.message}</p>;
  else if (route === "/jogadores") page = <Players data={data} isAdmin={isAdmin} />;
  else if (route.startsWith("/jogador/")) page = <PlayerProfile data={data} playerId={route.slice("/jogador/".length)} />;
  else if (route === "/partidas") page = <Matches data={data} isAdmin={isAdmin} />;
  else if (route.startsWith("/partida/")) page = <MatchView data={data} matchId={route.slice("/partida/".length)} />;
  else page = <Home data={data} />;

  return (
    <div className="min-h-screen">
      <Toaster richColors position="top-right" theme="dark" />
      <ProductTour open={tourOpen} onClose={() => setTourOpen(false)} />

      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <a href="#/" className="flex items-center gap-2 font-display text-lg font-extrabold">
            <Swords className="size-5 text-primary" aria-label="X5 da Galera" /> <span className="hidden sm:inline">X5 da Galera</span>
          </a>
          <nav className="flex items-center gap-1 text-sm sm:gap-3">
            <span className="hidden text-xs font-bold uppercase text-gold sm:inline">{SEASON}</span>
            {NAV.map((n) => (
              <a
                key={n.href}
                href={n.href}
                className={cn(
                  "rounded px-1.5 py-1 font-semibold hover:text-gold sm:px-2",
                  n.match(route) && "text-gold",
                )}
              >
                {"short" in n ? (
                  <>
                    <span className="sm:hidden">{n.short}</span>
                    <span className="hidden sm:inline">{n.label}</span>
                  </>
                ) : (
                  n.label
                )}
              </a>
            ))}
            <a
              href="#/entrar"
              className={cn(
                "rounded px-3 py-1 text-xs font-bold",
                isAdmin ? "border border-gold/50 text-gold" : "bg-primary text-primary-foreground",
              )}
            >
              {mode === "local" ? "Local" : session ? (isAdmin ? "Organizador" : "Conta") : "Entrar"}
            </a>
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-gold/40 bg-gold/10 px-2.5 py-1 text-xs font-bold text-gold hover:bg-gold/20"
            >
              <HelpCircle className="size-3.5" aria-label="Dúvida" /> <span className="hidden sm:inline">Dúvida</span>
            </button>
          </nav>
        </div>
        {mode === "local" && (
          <p className="border-t border-border bg-secondary/60 px-4 py-1 text-center text-[11px] text-muted-foreground">
            Modo local: os dados ficam só neste navegador. Configure o Supabase no <code>.env</code> pra valer pra todo mundo.
          </p>
        )}
      </header>

      {page}

      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        X5 da Galera · dados de partida pela{" "}
        <a href="https://www.opendota.com" target="_blank" rel="noreferrer" className="hover:text-gold">
          OpenDota
        </a>{" "}
        · GG WP 🍔
      </footer>
    </div>
  );
}
