import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { weekdayName, type DayCount } from "@/lib/zoeira";

const INK_MUTED = "var(--muted-foreground)";
const GRID = "var(--line-strong)";
const BAR = "var(--gold)";
const BAR_SOFT = "var(--gold-deep)";

function DayTooltip({ active, payload }: { active?: boolean; payload?: { payload: DayCount }[] }) {
  const d = payload?.[0]?.payload;
  if (!active || !d) return null;
  return (
    <div className="chamfer-sm border border-line-strong bg-background px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-foreground">
        {weekdayName(d.weekday)}, {d.label}
      </p>
      <p className="text-foreground">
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
          <CartesianGrid vertical={false} stroke={GRID} strokeOpacity={0.6} />
          <XAxis dataKey="label" tick={{ fill: INK_MUTED, fontSize: 10 }} tickLine={false} axisLine={false} interval={1} />
          <YAxis allowDecimals={false} domain={[0, max]} tick={{ fill: INK_MUTED, fontSize: 10 }} tickLine={false} axisLine={false} />
          <Tooltip content={<DayTooltip />} cursor={{ fill: "var(--secondary)", opacity: 0.6 }} />
          <Bar dataKey="games" radius={[2, 2, 0, 0]} maxBarSize={28}>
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

export default DailyGamesChart;
