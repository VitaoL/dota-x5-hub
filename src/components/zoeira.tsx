import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Flame } from "lucide-react";
import { PlayerPhoto } from "@/components/bits";
import type { Player } from "@/lib/store";
import { sortear, TITULOS } from "@/lib/frases";
import { todayKeyBR, weekdayName, type DayCount, type Zoeira } from "@/lib/zoeira";
import { cn } from "@/lib/utils";

const INK_MUTED = "var(--muted-foreground)";
const GRID = "var(--border)";
const BAR = "var(--gold)";
const BAR_SOFT = "color-mix(in oklch, var(--gold) 45%, var(--card))";

function DayTooltip({ active, payload }: { active?: boolean; payload?: { payload: DayCount }[] }) {
  const d = payload?.[0]?.payload;
  if (!active || !d) return null;
  return (
    <div className="rounded-md border border-border bg-background px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold">
        {weekdayName(d.weekday)}, {d.label}
      </p>
      <p>
        {d.games} {d.games === 1 ? "partida" : "partidas"}
        {d.games > 0 && (
          <span className="text-muted-foreground">
            {" "}· {d.wins}V {d.losses}D
          </span>
        )}
      </p>
    </div>
  );
}

/** Partidas por dia nos últimos 14 dias; o dia recorde ganha destaque e rótulo. */
export function DailyGamesChart({ chart, busiestKey }: { chart: DayCount[]; busiestKey?: string }) {
  const max = Math.max(1, ...chart.map((d) => d.games));
  return (
    <div className="h-48 w-full" role="img" aria-label="Partidas por dia nos últimos 14 dias">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chart} margin={{ top: 20, right: 4, left: -24, bottom: 0 }} barCategoryGap={3}>
          <CartesianGrid vertical={false} stroke={GRID} strokeOpacity={0.5} />
          <XAxis dataKey="label" tick={{ fill: INK_MUTED, fontSize: 10 }} tickLine={false} axisLine={false} interval={1} />
          <YAxis allowDecimals={false} domain={[0, max]} tick={{ fill: INK_MUTED, fontSize: 10 }} tickLine={false} axisLine={false} />
          <Tooltip content={<DayTooltip />} cursor={{ fill: "var(--secondary)", opacity: 0.6 }} />
          <Bar dataKey="games" radius={[4, 4, 0, 0]} maxBarSize={28}>
            {chart.map((d) => (
              <Cell key={d.key} fill={d.key === busiestKey ? BAR : BAR_SOFT} />
            ))}
            <LabelList
              dataKey="games"
              position="top"
              content={({ x, y, width, value, index }) =>
                chart[index as number]?.key === busiestKey && Number(value) > 0 ? (
                  <text
                    x={Number(x) + Number(width) / 2}
                    y={Number(y) - 6}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={700}
                    fill="var(--foreground)"
                  >
                    {String(value)}
                  </text>
                ) : null
              }
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Ficha da zoeira do perfil: manchete, números do mês e gráfico. */
export function ZoeiraCard({ z }: { z: Zoeira }) {
  const [headline, ...rest] = z.roasts;
  return (
    <div className="space-y-4 rounded-lg border border-gold/40 bg-lava p-4">
      <div>
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold">
          <Flame className="size-4" /> Ficha da zoeira · últimos {z.days} dias
        </p>
        <p className="mt-2 font-display text-xl font-bold leading-snug">{headline}</p>
        {rest.length > 0 && (
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            {rest.map((r) => (
              <li key={r}>• {r}</li>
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
        <p className="mb-1 text-xs font-semibold text-muted-foreground">Partidas por dia (últimos 14 dias)</p>
        <DailyGamesChart chart={z.chart} busiestKey={z.busiest?.key} />
      </div>
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-md bg-background/60 p-3">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="font-display text-2xl font-bold">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** Página inicial: top 3 de quem mais jogou num dia só, com a frase de cada um. */
export function GangZoeira({
  rows,
  loading,
  failed,
}: {
  rows: { player: Player; z: Zoeira }[];
  loading: number;
  failed: number;
}) {
  // Top 3 de quem mais jogou num dia só (desempate: total no mês).
  const top3 = [...rows]
    .filter((r) => r.z.games > 0)
    .sort((a, b) => (b.z.busiest?.games ?? 0) - (a.z.busiest?.games ?? 0) || b.z.games - a.z.games)
    .slice(0, 3);
  const max = Math.max(1, ...top3.map((r) => r.z.busiest?.games ?? 0));

  if (top3.length === 0 && loading === 0) return null;

  return (
    <section>
      <h2 className="font-display text-2xl font-bold">{sortear(TITULOS, todayKeyBR())}</h2>
      <p className="mb-4 text-xs text-muted-foreground">
        Quem mais jogou num dia só nos últimos 30 dias, pela OpenDota.
        {loading > 0 && " Carregando…"}
        {failed > 0 && ` ${failed} não respondeu, tenta de novo depois.`}
      </p>
      <ol className="grid gap-4 md:grid-cols-3">
        {top3.map(({ player, z }, i) => (
          <li key={player.id}>
            <a
              href={`#/jogador/${player.id}`}
              className={cn(
                "flex h-full flex-col gap-3 rounded-lg border bg-card p-4 transition hover:-translate-y-0.5",
                i === 0 ? "border-gold/60 bg-lava" : "border-border hover:border-gold/50",
              )}
            >
              <div className="flex items-center gap-3">
                <span className="text-3xl" aria-label={`${i + 1}º lugar`}>
                  {["🥇", "🥈", "🥉"][i]}
                </span>
                <PlayerPhoto player={player} className="size-14 shrink-0 rounded-md text-base" />
                <div className="min-w-0">
                  <p className={cn("truncate font-display text-lg font-bold", i === 0 && "text-gold")}>{player.nickname}</p>
                  <p className="text-xs text-muted-foreground">
                    {z.busiest ? `${z.busiest.games} partidas · ${weekdayName(z.busiest.weekday)}, ${z.busiest.label}` : ""}
                  </p>
                </div>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-secondary" aria-hidden>
                <div className="h-full rounded-full bg-gold" style={{ width: `${((z.busiest?.games ?? 0) / max) * 100}%` }} />
              </div>
              <p className="text-sm leading-snug">{z.roasts[0]}</p>
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
