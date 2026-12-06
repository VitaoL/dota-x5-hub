import { lazy, Suspense } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Flame, RefreshCw } from "lucide-react";
import { PlayerPhoto } from "@/components/bits";
import { CountUp, Panel, Reveal, SectionHeading, StatBar, Tag, Ticker, type TickerItem } from "@/components/broadcast";
import { Button } from "@/components/ui/button";
import { SEASON } from "@/config";
import type { Player } from "@/lib/store";
import { sortear, TITULOS } from "@/lib/frases";
import { todayKeyBR, weekdayName, type Zoeira } from "@/lib/zoeira";
import { cn } from "@/lib/utils";

// recharts fica fora do bundle principal: só baixa quando alguém abre uma ficha da zoeira.
const DailyGamesChart = lazy(() => import("./zoeira-chart"));

/** Tira emoji das frases (as manchetes antigas têm) pra não virar marcador visual. */
const stripEmoji = (s: string) =>
  s
    .replace(/[\p{Extended_Pictographic}‍️]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

/** Ficha da zoeira do perfil: manchete, números do mês e gráfico. */
export function ZoeiraCard({ z }: { z: Zoeira }) {
  const [headline, ...rest] = z.roasts;
  return (
    <Panel tone="gold" edge="gold" className="space-y-5 p-4 sm:p-6">
      <div className="pl-2">
        <Tag tone="gold" icon={Flame}>
          Ficha da zoeira · {z.days} dias
        </Tag>
        <p className="mt-3 font-display text-2xl font-bold leading-tight text-foreground sm:text-3xl">
          {stripEmoji(headline ?? "")}
        </p>
        {rest.length > 0 && (
          <ul className="mt-3 space-y-1.5 text-sm text-foreground">
            {rest.map((r) => (
              <li key={r} className="flex gap-2">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rotate-45 bg-gold" />
                <span className="min-w-0">{stripEmoji(r)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Tile label="Partidas" value={z.games} />
        <Tile label="Horas de Dota" value={`${z.hours}h`} />
        <Tile label="Vitórias" value={`${z.winrate}%`} sub={`${z.wins}V ${z.losses}D`} />
        <Tile
          label="Recorde num dia"
          value={z.busiest?.games ?? 0}
          sub={z.busiest ? `${weekdayName(z.busiest.weekday)}, ${z.busiest.label}` : undefined}
        />
      </div>

      <div>
        <p className="label-caps mb-1 text-muted-foreground">Partidas por dia · últimos 14 dias</p>
        <Suspense fallback={<div className="h-48 w-full bg-secondary" aria-hidden />}>
          <DailyGamesChart chart={z.chart} busiestKey={z.busiest?.key} />
        </Suspense>
      </div>
    </Panel>
  );
}

function Tile({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="chamfer-sm min-w-0 bg-background p-3">
      <p className="label-caps text-muted-foreground">{label}</p>
      <p className="num text-3xl font-bold leading-tight text-foreground">{value}</p>
      {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** Página inicial: top 3 de quem mais jogou num dia só, com a frase de cada um, e o letreiro da zoeira. */
export function GangZoeira({
  rows,
  loading,
  failed,
  playerCount = 0,
  matchCount = 0,
}: {
  rows: { player: Player; z: Zoeira }[];
  loading: number;
  failed: number;
  playerCount?: number;
  matchCount?: number;
}) {
  // Top 3 de quem mais jogou num dia só (desempate: total no mês).
  const top3 = [...rows]
    .filter((r) => r.z.games > 0)
    .sort((a, b) => (b.z.busiest?.games ?? 0) - (a.z.busiest?.games ?? 0) || b.z.games - a.z.games)
    .slice(0, 3);
  const max = Math.max(1, ...top3.map((r) => r.z.busiest?.games ?? 0));

  const queryClient = useQueryClient();
  const retry = () =>
    void queryClient.refetchQueries({
      queryKey: ["od-zoeira"],
      predicate: (q) => q.state.status === "error",
    });

  // Linhas do letreiro: as frases da zoeira; sem elas, as da casa.
  const lines: TickerItem[] = top3.flatMap(({ player, z }) =>
    z.roasts.slice(0, 2).map((r, i) => ({
      id: `${player.id}-${i}`,
      content: (
        <>
          <b className="mr-2 font-display uppercase tracking-wide text-gold">{player.nickname}</b>
          {stripEmoji(r)}
        </>
      ),
    })),
  );
  const house: TickerItem[] = [
    { id: "h-season", content: <>{SEASON} · Dota 2 · 5 contra 5</> },
    {
      id: "h-players",
      content: <>{playerCount} {playerCount === 1 ? "jogador" : "jogadores"} no elenco</>,
    },
    {
      id: "h-matches",
      content: <>{matchCount} {matchCount === 1 ? "partida jogada" : "partidas jogadas"}</>,
    },
    { id: "h-times", content: <>Monte os times e bora jogar</> },
  ];
  const items = lines.length > 0 ? lines : house;
  const hasNotice = failed > 0;

  return (
    <section aria-label="Zoeira da galera">
      <Reveal>
        <SectionHeading
          icon={Flame}
          kicker="Zoeira da galera"
          title={
            top3.length > 0 ? stripEmoji(sortear(TITULOS, todayKeyBR())) : "Letreiro da transmissão"
          }
        />
        {top3.length > 0 && (
          <p className="-mt-2 mb-5 text-sm text-muted-foreground">
            Quem mais jogou num dia só nos últimos 30 dias, pela OpenDota.
            {loading > 0 && " Carregando mais gente…"}
          </p>
        )}
      </Reveal>

      {top3.length > 0 && (
        <ol className="grid gap-3 md:grid-cols-[1.35fr_1fr_1fr]">
          {top3.map(({ player, z }, i) => (
            <Reveal as="li" key={player.id} delay={i * 0.08} className="min-w-0">
              <Panel
                as="a"
                href={`#/jogador/${player.id}`}
                tone={i === 0 ? "gold" : "default"}
                edge={i === 0 ? "gold" : undefined}
                light
                className="tap flex h-full flex-col gap-3 p-4 transition-transform hover:-translate-y-0.5 sm:p-5"
              >
                <div className="flex items-center gap-3">
                  <span
                    aria-label={`${i + 1}º lugar`}
                    className={cn(
                      "num w-9 shrink-0 text-5xl font-extrabold leading-none",
                      ["text-gold", "text-silver", "text-bronze"][i],
                    )}
                  >
                    {i + 1}
                  </span>
                  <PlayerPhoto
                    player={player}
                    className={cn("chamfer-sm shrink-0 text-base", i === 0 ? "size-16" : "size-14")}
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "truncate font-display font-bold uppercase leading-tight tracking-wide",
                        i === 0 ? "text-2xl text-gold" : "text-xl text-foreground",
                      )}
                    >
                      {player.nickname}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {z.busiest ? `${weekdayName(z.busiest.weekday)}, ${z.busiest.label}` : ""}
                    </p>
                  </div>
                  <p className="shrink-0 text-right">
                    <span className="num block text-4xl font-extrabold leading-none text-foreground">
                      <CountUp value={z.busiest?.games ?? 0} />
                    </span>
                    <span className="label-caps text-muted-foreground">num dia</span>
                  </p>
                </div>
                <StatBar value={z.busiest?.games ?? 0} max={max} tone="gold" />
                <p className="text-sm leading-snug text-foreground">{stripEmoji(z.roasts[0] ?? "")}</p>
              </Panel>
            </Reveal>
          ))}
        </ol>
      )}

      <Reveal className={top3.length > 0 ? "mt-4" : ""}>
        <Ticker items={items} label="Zoeira" className="chamfer-sm" />
        {hasNotice && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Tag tone="dire">OpenDota fora do ar</Tag>
            <p className="min-w-0 flex-1 text-sm text-muted-foreground">
              {failed === 1 ? "1 jogador não respondeu." : `${failed} jogadores não responderam.`} Tenta de novo daqui
              a pouco.
            </p>
            <Button size="sm" variant="outline" onClick={retry}>
              <RefreshCw className="size-4" /> Tentar de novo
            </Button>
          </div>
        )}
      </Reveal>
    </section>
  );
}
