import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, RefreshCw, ScanLine } from "lucide-react";
import { Tag } from "@/components/broadcast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useHeroes, useX5Mutation } from "@/lib/hooks";
import { formatDuration, parseMatchId } from "@/lib/opendota";
import {
  extractScoreboard,
  loadAliases,
  printImportAvailable,
  refreshSteamNames,
  saveConfirmedAliases,
  toImportError,
} from "@/lib/scoreboard/api";
import { prepareImages } from "@/lib/scoreboard/image";
import { matchNicknames, type NickMatch, type PlayerAlias } from "@/lib/scoreboard/nickmatch";
import {
  buildPrintMatch,
  buildReviewState,
  killSumMismatch,
  printFingerprint,
  reviewProblem,
  teamKills,
  updateHeader,
  type HeaderField,
  type ReviewState,
} from "@/lib/scoreboard/review";
import type { SteamNamesResponse } from "@/lib/scoreboard/types";
import { store, type MatchInput, type MatchStatInput, type X5Data } from "@/lib/store";
import { todayKeyBR } from "@/lib/zoeira";
import { cn } from "@/lib/utils";
import { ImageDrop } from "./ImageDrop";
import { NumField, ReviewTable, STAT_FIELDS } from "./ReviewTable";

type Stage = "pick" | "reading" | "review" | "saved";

function parseDuration(text: string): number | null {
  const m = /^\s*(\d{1,3}):([0-5]?\d)\s*$/.exec(text);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function joinPt(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;
}

function DurationField({ value, uncertain, onChange }: { value: number | null; uncertain: boolean; onChange: (v: number | null) => void }) {
  const [text, setText] = useState(value === null ? "" : formatDuration(value));
  return (
    <label className="block min-w-0 text-xs text-muted-foreground">
      <span className="label-caps">
        Duração (mm:ss)
        {uncertain && <span className="sr-only"> (leitura incerta)</span>}
      </span>
      <Input
        aria-label="Duração (mm:ss)"
        value={text}
        placeholder="42:10"
        inputMode="numeric"
        onChange={(e) => {
          setText(e.target.value);
          onChange(parseDuration(e.target.value));
        }}
        className={cn("mt-0.5 min-w-0", uncertain ? "border-gold" : value === null && "border-dire")}
      />
    </label>
  );
}

export function PrintImport({ data }: { data: X5Data }) {
  const heroesQuery = useHeroes();
  const heroes = heroesQuery.data;
  const [stage, setStage] = useState<Stage>("pick");
  const [files, setFiles] = useState<File[]>([]);
  const [review, setReview] = useState<ReviewState | null>(null);
  const [links, setLinks] = useState<Record<number, string>>({});
  const [matches, setMatches] = useState<Record<number, NickMatch>>({});
  const [manual, setManual] = useState<Set<number>>(new Set());
  const [date, setDate] = useState(() => todayKeyBR());
  const [steam, setSteam] = useState<{ state: "loading" | "ok" | "failed"; synced: number; failed: number }>({
    state: "loading",
    synced: 0,
    failed: 0,
  });
  const [savedKey, setSavedKey] = useState<{ id: string; fp: string } | null>(null);

  const runRef = useRef(0);
  const mountedRef = useRef(true);
  const aliasesRef = useRef<PlayerAlias[]>([]);
  const prepRef = useRef<Promise<unknown>>(Promise.resolve());
  // Escolhas manuais por nome lido: sobrevivem a uma nova leitura com mais prints.
  const manualByName = useRef(new Map<string, string>());

  // O TanStack Query só chama os callbacks do mutate() enquanto o componente está montado,
  // então guardar os apelidos precisa acontecer dentro da própria mutação.
  const aliasesFailedRef = useRef(false);
  const save = useX5Mutation(
    async ({ built, pairs }: { built: { match: MatchInput; stats: MatchStatInput[] }; pairs: { playerId: string; alias: string }[] }) => {
      await store.addMatch(built.match, built.stats);
      aliasesFailedRef.current = false;
      try {
        await saveConfirmedAliases(pairs);
      } catch {
        aliasesFailedRef.current = true;
      }
    },
  );

  function applySteam(res: SteamNamesResponse) {
    const failed = res.players.filter((p) => p.error).length;
    setSteam({ state: "ok", synced: res.players.length - failed, failed });
  }

  async function syncNames(force: boolean) {
    setSteam((s) => ({ ...s, state: "loading" }));
    const job = (async () => {
      try {
        const res = await refreshSteamNames(force ? { force: true } : {});
        if (mountedRef.current) applySteam(res);
      } catch {
        if (mountedRef.current) setSteam({ state: "failed", synced: 0, failed: 0 });
      }
      try {
        const list = await loadAliases();
        aliasesRef.current = list;
      } catch {
        /* sem apelidos guardados: o par por nickname do hub continua valendo */
      }
    })();
    prepRef.current = job;
    await job;
  }

  useEffect(() => {
    mountedRef.current = true;
    if (printImportAvailable()) void syncNames(false);
    return () => {
      mountedRef.current = false;
      runRef.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function read() {
    const run = ++runRef.current;
    setStage("reading");
    try {
      const prepared = await prepareImages(files);
      const res = await extractScoreboard(prepared.map(({ mediaType, data: b64 }) => ({ mediaType, data: b64 })));
      await prepRef.current;
      if (run !== runRef.current || !mountedRef.current) return;
      const state = buildReviewState(res.extraction, heroes);
      const found = matchNicknames(
        state.rows.map((r) => ({ name: r.name, nameTruncated: r.nameTruncated })),
        data.players.map((p) => ({ id: p.id, nickname: p.nickname })),
        aliasesRef.current,
      );
      const nextLinks: Record<number, string> = {};
      const nextMatches: Record<number, NickMatch> = {};
      const nextManual = new Set<number>();
      const used = new Set<string>();
      state.rows.forEach((r, i) => {
        const chosen = manualByName.current.get(r.name);
        if (chosen !== undefined && (chosen === "" || !used.has(chosen))) {
          nextLinks[r.slot] = chosen;
          if (chosen) used.add(chosen);
          nextManual.add(r.slot);
          return;
        }
        nextMatches[r.slot] = found[i];
      });
      state.rows.forEach((r, i) => {
        if (nextManual.has(r.slot)) return;
        const id = found[i].playerId;
        nextLinks[r.slot] = id && !used.has(id) ? id : "";
        if (nextLinks[r.slot]) used.add(id!);
      });
      setReview(state);
      setLinks(nextLinks);
      setMatches(nextMatches);
      setManual(nextManual);
      setStage("review");
    } catch (err) {
      const e = await toImportError(err);
      if (run !== runRef.current || !mountedRef.current) return;
      toast.error(e.message);
      setStage("pick");
    }
  }

  function cancelRead() {
    runRef.current++;
    setStage("pick");
  }

  function setLink(slot: number, playerId: string) {
    const row = review?.rows.find((r) => r.slot === slot);
    if (row) manualByName.current.set(row.name, playerId);
    setLinks((l) => ({ ...l, [slot]: playerId }));
    setManual((m) => new Set(m).add(slot));
  }

  function reset() {
    runRef.current++;
    manualByName.current.clear();
    setFiles([]);
    setReview(null);
    setLinks({});
    setMatches({});
    setManual(new Set());
    setSavedKey(null);
    setDate(todayKeyBR());
    setStage("pick");
  }

  const problem = review ? reviewProblem(review, links) : null;
  const matchIdText = review ? parseMatchId(review.matchId) ?? "" : "";
  const fingerprint = review ? printFingerprint(review) : "";
  const duplicate = useMemo(
    () =>
      Boolean(review) &&
      data.matches.some((m) => (matchIdText !== "" && m.externalMatchId === matchIdText) || (!!m.printFingerprint && m.printFingerprint === fingerprint)),
    [review, data.matches, matchIdText, fingerprint],
  );
  const mismatch = review ? killSumMismatch(review) : { radiant: false, dire: false };

  const missingColumns = useMemo(() => {
    if (!review) return [];
    const linkedRows = review.rows.filter((r) => links[r.slot]);
    return STAT_FIELDS.filter((f) => linkedRows.some((r) => r[f.key] === null)).map((f) => f.name.toLowerCase());
  }, [review, links]);

  function confirmSave() {
    if (!review || duplicate || problem) return;
    const built = buildPrintMatch(review, links, heroes, { date: date || undefined });
    const pairs = review.rows
      .filter((r) => links[r.slot] && r.name.trim())
      .map((r) => ({ playerId: links[r.slot], alias: r.name }));
    save.mutate({ built, pairs }, {
      onSuccess: () => {
        if (!mountedRef.current) return;
        if (aliasesFailedRef.current) toast.warning("Partida salva, mas não deu pra lembrar os nomes.");
        else toast.success("Partida no mural! Ranking atualizado.");
        setSavedKey({ id: built.match.externalMatchId, fp: built.match.printFingerprint ?? "" });
        setStage("saved");
      },
      onError: (err) => toast.error(err.message),
    });
  }

  const savedMatch = savedKey
    ? data.matches.find((m) => (savedKey.id && m.externalMatchId === savedKey.id) || (savedKey.fp && m.printFingerprint === savedKey.fp))
    : undefined;

  const hdr = (f: HeaderField) => review?.headerUncertain.includes(f) ?? false;
  const heroesLoading = heroesQuery.isLoading;
  const heroesFailed = !heroes && heroesQuery.isError;

  if (!printImportAvailable()) {
    return (
      <p className="chamfer-sm border border-line-strong bg-background/60 p-4 text-sm">
        Importar por print precisa do servidor do site. No modo local e no demo, use o Match ID.
      </p>
    );
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground" role="status">
        {steam.state === "loading" && <Tag tone="live">Conferindo nomes na Steam</Tag>}
        {steam.state === "ok" && (
          <Tag tone="neutral">
            {steam.synced} {steam.synced === 1 ? "jogador sincronizado" : "jogadores sincronizados"}
            {steam.failed > 0 ? ` · ${steam.failed} sem resposta` : ""}
          </Tag>
        )}
        {steam.state === "failed" && (
          <Tag tone="neutral" icon={AlertTriangle}>
            Steam fora do ar: uso os nomes já guardados e os apelidos do hub
          </Tag>
        )}
        <button
          type="button"
          onClick={() => void syncNames(true)}
          disabled={steam.state === "loading"}
          className="inline-flex min-h-11 items-center gap-1 px-2 font-semibold underline-offset-2 hover:underline disabled:opacity-60"
        >
          <RefreshCw aria-hidden className="size-3.5" /> Atualizar nomes
        </button>
      </div>

      {(stage === "pick" || stage === "reading") && (
        <div className="space-y-3">
          <ImageDrop files={files} onChange={setFiles} disabled={stage === "reading"} />
          {stage === "reading" ? (
            <div className="flex flex-wrap items-center gap-3">
              <Tag tone="live">Lendo o placar… (até 1 min)</Tag>
              <Button variant="ghost" onClick={cancelRead}>
                Cancelar
              </Button>
            </div>
          ) : (
            <Button onClick={() => void read()} disabled={files.length === 0 || heroesLoading}>
              <ScanLine aria-hidden className="size-4" /> {heroesLoading ? "Carregando heróis…" : "Ler placar"}
            </Button>
          )}
        </div>
      )}

      {stage === "review" && review && (
        <div className="space-y-4">
          <div className="chamfer-sm grid min-w-0 gap-3 border border-line-strong bg-background/60 p-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block min-w-0 text-xs text-muted-foreground">
              <span className="label-caps">
                Match ID (opcional)
                {hdr("matchId") && <span className="sr-only"> (leitura incerta)</span>}
              </span>
              <Input
                aria-label="Match ID"
                inputMode="numeric"
                value={review.matchId}
                onChange={(e) => setReview(updateHeader(review, "matchId", e.target.value.replace(/\D/g, "")))}
                className={cn("mt-0.5 min-w-0", hdr("matchId") && "border-gold")}
              />
            </label>
            <label className="block min-w-0 text-xs text-muted-foreground">
              <span className="label-caps">Data</span>
              <Input aria-label="Data da partida" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-0.5 min-w-0" />
            </label>
            <DurationField value={review.durationSec} uncertain={hdr("durationSec")} onChange={(v) => setReview(updateHeader(review, "durationSec", v))} />
            <fieldset className="min-w-0">
              <legend className="label-caps text-xs text-muted-foreground">
                Quem venceu
                {hdr("winner") && <span className="sr-only"> (leitura incerta)</span>}
              </legend>
              <div className={cn("mt-0.5 flex gap-2", hdr("winner") && "chamfer-sm border border-gold")}>
                {(["radiant", "dire"] as const).map((t) => (
                  <label key={t} className="flex min-h-11 flex-1 items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="print-winner"
                      className="size-5"
                      checked={review.winner === t}
                      onChange={() => setReview(updateHeader(review, "winner", t))}
                    />
                    <span className={t === "radiant" ? "text-radiant" : "text-dire"}>{t === "radiant" ? "Radiant" : "Dire"}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <NumField
              short="Abates Radiant"
              label="Placar Radiant"
              value={review.radiantScore}
              uncertain={hdr("radiantScore")}
              missing={review.radiantScore === null}
              onChange={(v) => setReview(updateHeader(review, "radiantScore", v))}
            />
            <NumField
              short="Abates Dire"
              label="Placar Dire"
              value={review.direScore}
              uncertain={hdr("direScore")}
              missing={review.direScore === null}
              onChange={(v) => setReview(updateHeader(review, "direScore", v))}
            />
          </div>

          {(["radiant", "dire"] as const)
            .filter((t) => mismatch[t])
            .map((t) => (
              <p key={t} role="note" className="flex items-start gap-2 text-sm text-gold">
                <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
                <span>
                  {t === "radiant" ? "Radiant" : "Dire"}: a soma dos abates dá {teamKills(review.rows, t)} e o placar diz{" "}
                  {t === "radiant" ? review.radiantScore : review.direScore} — normal quando torre ou creep finaliza. Confere se o placar tá certo.
                </span>
              </p>
            ))}
          {heroesFailed && (
            <div role="alert" className="flex flex-wrap items-center gap-2 text-sm font-semibold text-dire">
              <AlertTriangle aria-hidden className="size-4 shrink-0" />
              <span>Não deu pra carregar a lista de heróis da OpenDota. Tenta de novo daqui a pouco.</span>
              <Button variant="ghost" onClick={() => void heroesQuery.refetch()} disabled={heroesQuery.isFetching}>
                <RefreshCw aria-hidden className="size-4" /> Tentar de novo
              </Button>
            </div>
          )}
          {review.notes && <p className="text-xs text-muted-foreground">Observação da leitura: {review.notes}</p>}
          {missingColumns.length > 0 && (
            <p role="alert" className="flex items-start gap-2 text-sm font-semibold text-dire">
              <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
              Faltam {joinPt(missingColumns)} — manda o print da parte da direita ou digita.
            </p>
          )}

          <ReviewTable
            state={review}
            onState={setReview}
            heroes={heroes}
            players={data.players.map((p) => ({ id: p.id, nickname: p.nickname }))}
            links={links}
            matches={matches}
            manual={manual}
            onLink={setLink}
          />

          {duplicate && (
            <p role="alert" className="text-sm font-semibold text-dire">
              Essa partida já está no mural, então não dá pra salvar de novo.
            </p>
          )}
          {problem && !duplicate && (
            <p role="status" className="text-sm text-muted-foreground">
              {problem}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button onClick={confirmSave} disabled={save.isPending || duplicate || Boolean(problem) || heroesLoading}>
              {save.isPending ? "Salvando…" : "Salvar no mural"}
            </Button>
            <Button variant="ghost" onClick={() => setStage("pick")}>
              Adicionar prints e reler
            </Button>
            <Button variant="ghost" onClick={reset}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {stage === "saved" && (
        <div className="space-y-3">
          <p className="text-sm font-semibold">Partida salva no mural.</p>
          <div className="flex flex-wrap gap-2">
            <a
              href={savedMatch ? `#/partida/${savedMatch.id}` : "#/partidas"}
              className="chamfer-sm inline-flex min-h-11 items-center border border-gold px-4 text-sm font-semibold uppercase tracking-wide text-gold"
            >
              Ver a partida
            </a>
            <Button variant="ghost" onClick={reset}>
              Subir outra por print
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
