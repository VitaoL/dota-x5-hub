import { lazy, Suspense, useEffect, useState } from "react";
import { LazyMotion, MotionConfig, domAnimation } from "motion/react";
import { Toaster } from "sonner";
import { ProductTour } from "@/components/product-tour";
import { MobileTabBar } from "@/components/shell/MobileTabBar";
import { SiteFooter } from "@/components/shell/SiteFooter";
import { SiteHeader } from "@/components/shell/SiteHeader";
import { useAuth, useX5Data } from "@/lib/hooks";
import { Home } from "@/pages/Home";

const Login = lazy(() => import("@/pages/Login").then((m) => ({ default: m.Login })));
const Matches = lazy(() => import("@/pages/Matches").then((m) => ({ default: m.Matches })));
const MatchView = lazy(() => import("@/pages/MatchView").then((m) => ({ default: m.MatchView })));
const PlayerProfile = lazy(() => import("@/pages/PlayerProfile").then((m) => ({ default: m.PlayerProfile })));
const Players = lazy(() => import("@/pages/Players").then((m) => ({ default: m.Players })));
const StartMatch = lazy(() => import("@/pages/StartMatch").then((m) => ({ default: m.StartMatch })));
const Teams = lazy(() => import("@/pages/Teams").then((m) => ({ default: m.Teams })));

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

/** Carregando: placar vazio com altura fixa, pra página não pular quando chega. */
function PageFallback({ label = "Carregando o X5" }: { label?: string }) {
  return (
    <main className="shell min-h-[60vh] py-8" role="status" aria-live="polite">
      <p className="label-caps text-gold">{label}</p>
      <div aria-hidden className="mt-3 h-10 w-2/3 max-w-sm animate-pulse bg-secondary chamfer-sm" />
      <div aria-hidden className="rule-gold mt-4" />
      <div aria-hidden className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="h-32 animate-pulse bg-card chamfer" />
        <div className="h-32 animate-pulse bg-card chamfer" />
      </div>
    </main>
  );
}

export default function App() {
  const route = useHashRoute();
  const [tourOpen, setTourOpen] = useState(false);
  const { data, isLoading, error } = useX5Data();
  const { isAdmin, mode, session } = useAuth();

  let page: React.ReactNode;
  if (route === "/entrar") page = <Login />;
  else if (route === "/jogar") page = <StartMatch />;
  else if (route === "/times") page = <Teams />;
  else if (isLoading) page = <PageFallback />;
  else if (error || !data)
    page = (
      <main className="shell py-12">
        <p className="tag tag-dire">Erro</p>
        <p className="mt-3 text-dire">Não deu pra carregar os dados: {(error as Error)?.message}</p>
      </main>
    );
  else if (route === "/jogadores") page = <Players data={data} isAdmin={isAdmin} />;
  else if (route.startsWith("/jogador/")) page = <PlayerProfile data={data} playerId={route.slice("/jogador/".length)} />;
  else if (route === "/partidas") page = <Matches data={data} isAdmin={isAdmin} />;
  else if (route.startsWith("/partida/")) page = <MatchView data={data} matchId={route.slice("/partida/".length)} />;
  else page = <Home data={data} />;

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <div className="pb-tabbar min-h-screen overflow-x-clip">
          <Toaster
            position="top-right"
            theme="dark"
            toastOptions={{
              unstyled: true,
              classNames: {
                toast:
                  "chamfer-sm flex w-full items-start gap-3 border-l-4 border-gold bg-card px-4 py-3 text-sm text-foreground shadow-panel",
                title: "font-display text-base font-bold uppercase tracking-wide",
                description: "text-muted-foreground",
                success: "!border-radiant",
                error: "!border-dire",
                warning: "!border-gold",
                info: "!border-gold",
                actionButton: "tap chamfer-sm bg-primary px-3 font-display font-bold uppercase text-primary-foreground",
                cancelButton: "tap chamfer-sm bg-secondary px-3 font-display font-bold uppercase text-foreground",
              },
            }}
          />
          <ProductTour open={tourOpen} onClose={() => setTourOpen(false)} />

          <SiteHeader
            route={route}
            mode={mode}
            isAdmin={isAdmin}
            hasSession={Boolean(session)}
            onOpenTour={() => setTourOpen(true)}
          />

          <Suspense fallback={<PageFallback />}>{page}</Suspense>

          <SiteFooter />
          <MobileTabBar route={route} />
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
