import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, ImageUp, KeyRound } from "lucide-react";
import { Panel, Tag } from "@/components/broadcast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useHeroes, useX5Mutation } from "@/lib/hooks";
import { linkProblem } from "@/lib/link";
import { parseMatchId } from "@/lib/opendota";
import {
  conferirPlacar,
  GEMINI_MODEL_PADRAO,
  heroIdByName,
  lerPlacar,
  montarPartida,
  parseDuration,
  sugerirJogadores,
  type JogadorLido,
} from "@/lib/placar";
import { store, type MatchInput, type MatchStatInput, type X5Data } from "@/lib/store";
import { todayKeyBR } from "@/lib/zoeira";
import { cn } from "@/lib/utils";

const KEY_STORAGE = "x5-gemini-key";
const MODEL_STORAGE = "x5-gemini-model";

function readStorage(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}
function writeStorage(key: string, value: string) {
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    /* navegador sem storage: a chave só vale até fechar a aba */
  }
}

interface Row extends JogadorLido {
  playerId: string;
}

const numberInput = "chamfer-sm h-8 w-full border border-input bg-background px-1.5 text-right text-sm tabular-nums";

/** Subir partida por print do placar: o Gemini lê, o organizador confere e salva. */
export function ImportPrint({ data }: { data: X5Data }) {
  const heroes = useHeroes().data;
  const [apiKey, setApiKey] = useState(() => readStorage(KEY_STORAGE));
  const [model, setModel] = useState(() => readStorage(MODEL_STORAGE) || GEMINI_MODEL_PADRAO);
  const [reading, setReading] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [scores, setScores] = useState({ radiant: 0, dire: 0 });
  const [winner, setWinner] = useState<"radiant" | "dire">("radiant");
  const [matchId, setMatchId] = useState("");
  const [playedAt, setPlayedAt] = useState(() => todayKeyBR());
  const [duration, setDuration] = useState("");
  const save = useX5Mutation(({ m, s }: { m: MatchInput; s: MatchStatInput[] }) => store.addMatch(m, s));

  const avisos = rows
    ? conferirPlacar({ radiantScore: scores.radiant, direScore: scores.dire, winner, players: rows })
    : [];
  const parsedId = parseMatchId(matchId);
  const duplicate = parsedId ? data.matches.some((m) => m.externalMatchId === parsedId) : false;

  async function ler(file: Blob | null | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Isso não é uma imagem. Envie um print (PNG ou JPG).");
    setReading(true);
    try {
      const lido = await lerPlacar(file, apiKey, model);
      const links = sugerirJogadores(lido.players, data.players);
      setRows(lido.players.map((p, i) => ({ ...p, playerId: links[i] })));
      setScores({ radiant: lido.radiantScore, dire: lido.direScore });
      setWinner(lido.winner ?? (lido.direScore > lido.radiantScore ? "dire" : "radiant"));
      toast.success("Print lido. Confira os números antes de salvar.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não consegui ler o print.");
    } finally {
      setReading(false);
    }
  }

  function patch(i: number, change: Partial<Row>) {
    setRows((r) => r && r.map((row, j) => (j === i ? { ...row, ...change } : row)));
  }

  function salvar() {
    if (!rows) return;
    if (!parsedId) return toast.error("Digite o Match ID do Dota (uns 10 dígitos). Ele aparece na aba OVERVIEW da partida.");
    if (duplicate) return toast.error("Essa partida já está no mural.");
    const problem = linkProblem(Object.fromEntries(rows.map((r, i) => [i, r.playerId])));
    if (problem) return toast.error(problem);
    const durationSec = duration.trim() ? parseDuration(duration) : 0;
    if (durationSec === null) return toast.error('A duração precisa estar assim: 35:39');

    const { match, stats } = montarPartida({
      matchId: parsedId,
      playedAt,
      durationSec,
      winner,
      radiantScore: scores.radiant,
      direScore: scores.dire,
      rows: rows.map((r) => ({ ...r, heroId: heroIdByName(heroes, r.heroName) })),
    });
    save.mutate(
      { m: match, s: stats },
      {
        onSuccess: () => {
          toast.success("Partida no mural! Ranking atualizado.");
          setRows(null);
          setMatchId("");
          setDuration("");
        },
        onError: (err) => toast.error(err.message),
      },
    );
  }

  return (
    <Panel
      as="section"
      tone="gold"
      edge="gold"
      className="space-y-4 p-5 pl-6"
      onPaste={(e: React.ClipboardEvent) => {
        const img = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith("image/"));
        if (img) {
          e.preventDefault();
          void ler(img);
        }
      }}
    >
      <div>
        <p className="label-caps text-gold">Mesa de importação</p>
        <h2 className="flex items-center gap-2 font-display text-2xl font-bold uppercase tracking-wide">
          <ImageUp aria-hidden className="size-5 text-gold" /> Subir por print
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Serve quando a OpenDota não achou a partida. Tire um print da aba <b>SCOREBOARD</b> (de preferência cortado só no placar),
          envie aqui ou cole com <b>Ctrl+V</b>. A leitura usa o Gemini grátis. XPM e dano não aparecem no placar, então ficam em 0.
        </p>
      </div>

      <div className="grid max-w-2xl gap-2 sm:grid-cols-[1fr_12rem]">
        <label className="space-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <KeyRound className="size-3.5" /> Chave do Gemini (fica só neste navegador){" "}
            <a className="text-gold underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
              pegar grátis
            </a>
          </span>
          <Input
            type="password"
            autoComplete="off"
            aria-label="Chave do Gemini"
            value={apiKey}
            onChange={(e) => {
              setApiKey(e.target.value);
              writeStorage(KEY_STORAGE, e.target.value.trim());
            }}
            placeholder="AIza…"
          />
        </label>
        <label className="space-y-1 text-xs text-muted-foreground">
          Modelo
          <Input
            aria-label="Modelo do Gemini"
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
              writeStorage(MODEL_STORAGE, e.target.value.trim() === GEMINI_MODEL_PADRAO ? "" : e.target.value.trim());
            }}
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild disabled={reading || !apiKey.trim()}>
          <label className={cn("cursor-pointer", (reading || !apiKey.trim()) && "pointer-events-none opacity-50")}>
            {reading ? "Lendo o print…" : rows ? "Ler outro print" : "Escolher print"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                void ler(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        </Button>
        {!apiKey.trim() && <span className="text-xs text-muted-foreground">Cole a chave do Gemini primeiro.</span>}
      </div>

      {rows && (
        <div className="chamfer-sm space-y-4 border border-line-strong bg-background/60 p-4">
          <div className="grid gap-2 sm:grid-cols-4">
            <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2">
              Match ID do Dota (aba OVERVIEW)
              <Input
                inputMode="numeric"
                value={matchId}
                onChange={(e) => setMatchId(e.target.value)}
                placeholder="Ex.: 9125105042"
                aria-invalid={Boolean(matchId) && !parsedId}
              />
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">
              Dia
              <Input type="date" value={playedAt} onChange={(e) => setPlayedAt(e.target.value)} />
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">
              Duração (opcional)
              <Input value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="35:39" />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="num text-lg font-bold">
              <input
                aria-label="Placar Radiant"
                type="number"
                min={0}
                value={scores.radiant}
                onChange={(e) => setScores((s) => ({ ...s, radiant: Math.max(0, Number(e.target.value) || 0) }))}
                className={cn(numberInput, "inline-block w-16 text-radiant")}
              />{" "}
              x{" "}
              <input
                aria-label="Placar Dire"
                type="number"
                min={0}
                value={scores.dire}
                onChange={(e) => setScores((s) => ({ ...s, dire: Math.max(0, Number(e.target.value) || 0) }))}
                className={cn(numberInput, "inline-block w-16 text-dire")}
              />
            </span>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Quem venceu
              <select
                value={winner}
                onChange={(e) => setWinner(e.target.value as "radiant" | "dire")}
                className="chamfer-sm h-8 border border-input bg-background px-2 text-sm"
              >
                <option value="radiant">Radiant</option>
                <option value="dire">Dire</option>
              </select>
            </label>
          </div>

          {avisos.length > 0 && (
            <ul role="alert" className="space-y-1 rounded border border-dire/50 bg-dire/10 p-3 text-sm text-dire">
              {avisos.map((a) => (
                <li key={a} className="flex items-start gap-2">
                  <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" /> {a}
                </li>
              ))}
            </ul>
          )}

          <datalist id="herois-placar">
            {Object.values(heroes ?? {}).map((h) => (
              <option key={h.id} value={h.name} />
            ))}
          </datalist>

          <div className="space-y-4">
            {(["radiant", "dire"] as const).map((team) => (
              <div key={team} className="space-y-2">
                <p className={cn("label-caps flex items-center gap-2 text-sm", team === "radiant" ? "text-radiant" : "text-dire")}>
                  {team === "radiant" ? "Radiant" : "Dire"} {winner === team && <Tag tone="gold">Venceu</Tag>}
                </p>
                <div className="hidden grid-cols-[1.2fr_1.2fr_1fr_3.5rem_3.5rem_3.5rem_5rem_4rem] gap-2 text-[11px] uppercase text-muted-foreground lg:grid">
                  <span>No print</span>
                  <span>Jogador do site</span>
                  <span>Herói</span>
                  <span className="text-right">K</span>
                  <span className="text-right">D</span>
                  <span className="text-right">A</span>
                  <span className="text-right">Net</span>
                  <span className="text-right">GPM</span>
                </div>
                {rows.map((r, i) =>
                  r.team !== team ? null : (
                    <div
                      key={i}
                      className="grid grid-cols-2 items-center gap-2 text-sm lg:grid-cols-[1.2fr_1.2fr_1fr_3.5rem_3.5rem_3.5rem_5rem_4rem]"
                    >
                      <Input
                        aria-label={`Nome no print, linha ${i + 1}`}
                        value={r.nickname}
                        onChange={(e) => patch(i, { nickname: e.target.value })}
                        className="h-8"
                      />
                      <select
                        aria-label={`Jogador do site para ${r.nickname || `linha ${i + 1}`}`}
                        value={r.playerId}
                        onChange={(e) => patch(i, { playerId: e.target.value })}
                        className={cn(
                          "chamfer-sm h-8 w-full border border-input bg-background px-2 text-sm",
                          !r.playerId && "border-dire/60 text-muted-foreground",
                        )}
                      >
                        <option value="">— não é da galera —</option>
                        {data.players.map((pl) => (
                          <option key={pl.id} value={pl.id}>
                            {pl.nickname}
                          </option>
                        ))}
                      </select>
                      <Input
                        aria-label={`Herói de ${r.nickname || `linha ${i + 1}`}`}
                        list="herois-placar"
                        value={r.heroName}
                        onChange={(e) => patch(i, { heroName: e.target.value })}
                        className={cn("h-8", heroes && !heroIdByName(heroes, r.heroName) && "border-dire/60")}
                      />
                      {(["kills", "deaths", "assists", "netWorth", "gpm"] as const).map((k) => (
                        <input
                          key={k}
                          aria-label={`${k} de ${r.nickname || `linha ${i + 1}`}`}
                          type="number"
                          min={0}
                          value={r[k]}
                          onChange={(e) => patch(i, { [k]: Math.max(0, Number(e.target.value) || 0) })}
                          className={numberInput}
                        />
                      ))}
                    </div>
                  ),
                )}
              </div>
            ))}
          </div>

          {duplicate && (
            <p role="alert" className="text-sm font-semibold text-dire">
              Essa partida já está no mural, então não dá pra salvar de novo.
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button onClick={salvar} disabled={save.isPending || duplicate}>
              {save.isPending ? "Salvando…" : "Salvar no mural"}
            </Button>
            <Button variant="ghost" onClick={() => setRows(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </Panel>
  );
}
