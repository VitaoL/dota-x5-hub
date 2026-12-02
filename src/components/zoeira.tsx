import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Flame } from "lucide-react";
import { PlayerPhoto } from "@/components/bits";
import type { Player } from "@/lib/store";
import { weekdayName, type DayCount, type Zoeira } from "@/lib/zoeira";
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

/** Quem mais jogou nos últimos 30 dias (barras horizontais, ordenadas). */
export function GangGamesChart({ rows }: { rows: { player: Player; z: Zoeira }[] }) {
  const data = [...rows]
    .sort((a, b) => b.z.games - a.z.games)
    .map((r) => ({ id: r.player.id, name: r.player.nickname, games: r.z.games, hours: r.z.hours }));
  return (
    <div style={{ height: Math.max(120, data.length * 40) }} className="w-full" role="img" aria-label="Partidas por jogador nos últimos 30 dias">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 48, left: 8, bottom: 0 }} barCategoryGap={6}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="name"
            width={120}
            tick={{ fill: "var(--foreground)", fontSize: 12 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--secondary)", opacity: 0.6 }}
            content={({ active, payload }) => {
              const d = payload?.[0]?.payload as (typeof data)[number] | undefined;
              if (!active || !d) return null;
              return (
                <div className="rounded-md border border-border bg-background px-3 py-2 text-xs shadow-lg">
                  <p className="font-semibold">{d.name}</p>
                  <p>
                    {d.games} partidas · {d.hours}h
                  </p>
                </div>
              );
            }}
          />
          <Bar
            dataKey="games"
            fill={BAR}
            radius={[0, 4, 4, 0]}
            maxBarSize={24}
            className="cursor-pointer"
            onClick={(d: { id?: string }) => d?.id && (location.hash = `#/jogador/${d.id}`)}
          >
            <LabelList dataKey="games" position="right" fill="var(--foreground)" fontSize={12} fontWeight={700} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Mural da zoeira da página inicial: gráfico + manchete de cada um. */
export function GangZoeira({
  rows,
  loading,
  failed,
}: {
  rows: { player: Player; z: Zoeira }[];
  loading: number;
  failed: number;
}) {
  const ranked = [...rows].sort((a, b) => (b.z.busiest?.games ?? 0) - (a.z.busiest?.games ?? 0));
  return (
    <section className="rounded-lg border border-gold/40 bg-card">
      <div className="border-b border-border p-4">
        <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
          <Flame className="size-5 text-gold" /> Zoeira da galera
        </h2>
        <p className="text-xs text-muted-foreground">
          Direto da OpenDota, últimos 30 dias de todo mundo (não só do X5).
          {loading > 0 && ` Carregando ${loading}…`}
          {failed > 0 && ` ${failed} não respondeu, tenta de novo depois.`}
        </p>
      </div>
      {rows.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted-foreground">
          {loading > 0 ? "Buscando a ficha corrida da galera…" : "Coloca o ID do Dota nos jogadores pra liberar a zoeira."}
        </p>
      ) : (
        <div className="grid gap-6 p-4 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-semibold text-muted-foreground">Quem mais jogou (partidas em 30 dias)</p>
            <GangGamesChart rows={rows} />
          </div>
          <ul className="space-y-3">
            {ranked.map(({ player, z }, i) => (
              <li key={player.id}>
                <a href={`#/jogador/${player.id}`} className="flex gap-3 rounded-md p-1 hover:bg-secondary/60">
                  <PlayerPhoto player={player} className="size-12 shrink-0 rounded-md text-sm" />
                  <div className="min-w-0">
                    <p className={cn("text-sm font-bold", i === 0 && "text-gold")}>{player.nickname}</p>
                    <p className="text-sm leading-snug">{z.roasts[0]}</p>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
