import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, ImageOff, Pencil, Trash2, UserPlus } from "lucide-react";
import { Empty, PlayerPhoto } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useHeroes, useX5Mutation } from "@/lib/hooks";
import { heroBackgroundUrl, heroKey, imageLabel, imageUrl, PLAYER_IMAGES } from "@/lib/images";
import { fetchPlayerSummary, parseAccountId } from "@/lib/opendota";
import { buildStandings } from "@/lib/ranking";
import { store, type Player, type PlayerInput, type X5Data } from "@/lib/store";
import { cn } from "@/lib/utils";

export function Players({ data, isAdmin }: { data: X5Data; isAdmin: boolean }) {
  const [editing, setEditing] = useState<Player | "new" | null>(null);
  const standings = useMemo(
    () => new Map(buildStandings(data.players, data.matches, data.stats).map((s) => [s.player.id, s])),
    [data],
  );
  const remove = useX5Mutation((id: string) => store.deletePlayer(id));

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <div data-tour="players-header" className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-4xl font-extrabold">Jogadores</h1>
        {isAdmin && editing === null && (
          <Button onClick={() => setEditing("new")}>
            <UserPlus className="size-4" /> Cadastrar jogador
          </Button>
        )}
      </div>

      {isAdmin && editing !== null && (
        <PlayerForm
          key={editing === "new" ? "new" : editing.id}
          player={editing === "new" ? null : editing}
          players={data.players}
          onDone={() => setEditing(null)}
        />
      )}

      {data.players.length === 0 ? (
        <div className="mt-8">
          <Empty>Ninguém cadastrado ainda.</Empty>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.players.map((p) => {
            const s = standings.get(p.id);
            return (
              <article
                key={p.id}
                className="group overflow-hidden rounded-lg border border-border bg-card transition hover:-translate-y-0.5 hover:border-gold/50"
              >
                <a href={`#/jogador/${p.id}`} className="block">
                  <PlayerPhoto player={p} className="aspect-square w-full" />
                </a>
                <div className="space-y-2 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <a href={`#/jogador/${p.id}`} className="min-w-0 truncate font-display text-2xl font-bold hover:text-gold">
                      {p.nickname}
                    </a>
                    {isAdmin && (
                      <div className="flex shrink-0">
                        <Button size="icon" variant="ghost" aria-label={`Editar ${p.nickname}`} onClick={() => { setEditing(p); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-destructive"
                          aria-label={`Excluir ${p.nickname}`}
                          disabled={remove.isPending}
                          onClick={() => {
                            if (!confirm(`Excluir ${p.nickname}? As estatísticas dele nas partidas somem junto.`)) return;
                            remove.mutate(p.id, {
                              onSuccess: () => toast.success(`${p.nickname} saiu do X5`),
                              onError: (e) => toast.error(e.message),
                            });
                          }}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                  {p.hero && (
                    <p className="inline-flex rounded-full border border-accent/40 bg-accent/10 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-accent">
                      {p.hero}
                    </p>
                  )}
                  <p className="text-sm text-muted-foreground">
                    {s?.games ?? 0} jogos · K/D/A{" "}
                    <span className="font-semibold text-foreground">
                      {s?.kills ?? 0} / {s?.deaths ?? 0} / {s?.assists ?? 0}
                    </span>{" "}
                    · KDA <span className="text-gold">{(s?.kda ?? 0).toFixed(2)}</span>
                  </p>
                  {p.description ? (
                    <p className="whitespace-pre-line text-sm">{p.description}</p>
                  ) : (
                    <p className="text-sm text-muted-foreground">Sem descrição.</p>
                  )}
                  {!p.dotaAccountId && isAdmin && (
                    <p className="text-xs text-dire">⚠ Sem ID do Dota: não vai ser ligado nas partidas automaticamente.</p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

function PlayerForm({
  player,
  players,
  onDone,
}: {
  player: Player | null;
  players: Player[];
  onDone: () => void;
}) {
  const [nickname, setNickname] = useState(player?.nickname ?? "");
  const [dotaId, setDotaId] = useState(player?.dotaAccountId ? String(player.dotaAccountId) : "");
  const [hero, setHero] = useState(player?.hero ?? "");
  const [description, setDescription] = useState(player?.description ?? "");
  const [photo, setPhoto] = useState<string | null>(player?.photo ?? null);
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState<string | null>(null);

  const usedBy = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of players) if (p.photo && p.id !== player?.id) m.set(p.photo, p.nickname);
    return m;
  }, [players, player]);

  const save = useX5Mutation((input: PlayerInput) => store.savePlayer(input, player?.id));

  async function checkId() {
    const id = parseAccountId(dotaId);
    if (!id) return toast.error("ID inválido. Use o ID de amigo (Friend ID) do Dota.");
    setChecking(true);
    try {
      const s = await fetchPlayerSummary(id);
      setDotaId(String(id));
      setChecked(`${s.personaName} · ${s.medal}${s.record ? ` · ${s.record.winrate}% de vitória` : ""}`);
      if (!nickname.trim()) setNickname(s.personaName);
    } catch (e) {
      setChecked(null);
      toast.error(e instanceof Error ? e.message : "Não achei esse ID na OpenDota.");
    } finally {
      setChecking(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const name = nickname.trim();
    if (!name) return toast.error("Coloca o apelido.");
    let accountId: number | null = null;
    if (dotaId.trim()) {
      accountId = parseAccountId(dotaId);
      if (!accountId) return toast.error("ID do Dota inválido.");
    }
    save.mutate(
      {
        nickname: name,
        dotaAccountId: accountId,
        photo,
        hero: hero.trim() || null,
        description: description.trim() || null,
      },
      {
        onSuccess: () => {
          toast.success(player ? "Salvo!" : `${name} entrou no X5! 🎉`);
          onDone();
        },
        onError: (err) => toast.error(err.message),
      },
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-5 rounded-lg border border-gold/40 bg-card p-5">
      <h2 className="font-display text-xl font-bold">{player ? `Editar ${player.nickname}` : "Novo jogador"}</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="font-semibold">Apelido *</span>
          <Input value={nickname} maxLength={40} onChange={(e) => setNickname(e.target.value)} placeholder="Ex.: Giandonha" />
        </label>
        <div className="space-y-1 text-sm">
          <span className="font-semibold">ID do Dota (Friend ID)</span>
          <div className="flex gap-2">
            <Input
              value={dotaId}
              inputMode="numeric"
              onChange={(e) => {
                setDotaId(e.target.value);
                setChecked(null);
              }}
              placeholder="Ex.: 106863163"
            />
            <Button type="button" variant="outline" onClick={checkId} disabled={checking || !dotaId.trim()}>
              {checking ? "…" : "Testar"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {checked ? (
              <span className="text-radiant">✔ {checked}</span>
            ) : (
              "No Dota: clique no seu avatar → copie o 'ID de amigo'. Serve pra ligar o jogador às partidas."
            )}
          </p>
        </div>
        <label className="space-y-1 text-sm sm:col-span-2">
          <span className="font-semibold">Descrição</span>
          <Input
            value={description}
            maxLength={200}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex.: Só joga de hook e erra todos"
          />
        </label>
      </div>

      <HeroPicker value={hero} onChange={setHero} />

      <div className="space-y-2">
        <p className="text-sm font-semibold">Imagem</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          <button
            type="button"
            onClick={() => setPhoto(null)}
            className={cn(
              "flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs text-muted-foreground",
              photo === null && "border-gold text-gold ring-2 ring-gold",
            )}
          >
            <ImageOff className="size-5" /> Sem imagem
          </button>
          {PLAYER_IMAGES.map((file) => (
            <button
              key={file}
              type="button"
              title={imageLabel(file)}
              onClick={() => setPhoto(file)}
              className={cn(
                "relative aspect-square cursor-pointer overflow-hidden rounded-md border border-border",
                photo === file && "ring-2 ring-gold",
              )}
            >
              <img src={imageUrl(file)!} alt={imageLabel(file)} loading="lazy" className="size-full object-cover" />
              {photo === file && (
                <span className="absolute right-1 top-1 rounded-full bg-gold p-0.5 text-background">
                  <Check className="size-3" />
                </span>
              )}
              {usedBy.has(file) && (
                <span className="absolute inset-x-0 bottom-0 truncate bg-background/80 px-1 text-[10px]">
                  já é do {usedBy.get(file)}
                </span>
              )}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Quer uma imagem nova? Manda pro organizador que ele sobe no git (pasta <code>public/Img</code>) e ela aparece aqui.
        </p>
      </div>

      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Salvando…" : "Salvar"}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

/**
 * Escolhe o herói da zoeira clicando na imagem. Grava o nome do herói (texto), igual antes.
 * Usa o fundo de public/fundos-herois quando existe; senão, a arte oficial.
 */
function HeroPicker({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const { data: heroes, isLoading } = useHeroes();
  const [search, setSearch] = useState("");

  const list = useMemo(
    () => Object.values(heroes ?? {}).sort((a, b) => a.name.localeCompare(b.name)),
    [heroes],
  );
  const selected = list.find((h) => heroKey(h.name) === heroKey(value));
  const q = heroKey(search);
  const shown = q ? list.filter((h) => heroKey(h.name).includes(q) || (h.slug && heroKey(h.slug).includes(q))) : list;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">
          Herói da zoeira{" "}
          <span className="font-normal text-muted-foreground">
            · {value ? <span className="text-gold">{selected?.name ?? value}</span> : "nenhum"}
          </span>
        </p>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar herói…"
          className="h-8 w-48"
        />
      </div>

      {isLoading ? (
        <p className="text-xs text-muted-foreground">Carregando heróis…</p>
      ) : list.length === 0 ? (
        // OpenDota fora do ar: deixa escrever, pra não travar o cadastro.
        <Input value={value} maxLength={40} onChange={(e) => onChange(e.target.value)} placeholder="Ex.: Pudge" />
      ) : (
        <div className="grid max-h-80 grid-cols-4 gap-2 overflow-y-auto rounded-md border border-border p-2 sm:grid-cols-8">
          <button
            type="button"
            onClick={() => onChange("")}
            className={cn(
              "flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed text-[10px] text-muted-foreground",
              !value && "border-gold text-gold ring-2 ring-gold",
            )}
          >
            <ImageOff className="size-4" /> Nenhum
          </button>
          {value && !selected && (
            // Valor antigo que não é um herói (ex.: "Todos os heróis"): mantém selecionável.
            <button
              type="button"
              className="flex aspect-[3/4] cursor-pointer items-center justify-center rounded-md border border-gold p-1 text-center text-[10px] text-gold ring-2 ring-gold"
            >
              {value}
            </button>
          )}
          {shown.map((h) => {
            const bg = heroBackgroundUrl(h);
            const isSel = selected?.id === h.id;
            return (
              <button
                key={h.id}
                type="button"
                title={h.name}
                onClick={() => onChange(h.name)}
                className={cn(
                  "group relative aspect-[3/4] cursor-pointer overflow-hidden rounded-md border border-border bg-secondary",
                  isSel && "ring-2 ring-gold",
                )}
              >
                {(bg ?? h.img) && (
                  <img
                    src={bg ?? h.img!}
                    alt=""
                    loading="lazy"
                    className={cn("size-full object-cover transition group-hover:scale-105", bg ? "object-top" : "")}
                  />
                )}
                <span className="absolute inset-x-0 bottom-0 truncate bg-black/75 px-1 py-0.5 text-[10px] text-white">
                  {h.name}
                </span>
                {isSel && (
                  <span className="absolute right-1 top-1 rounded-full bg-gold p-0.5 text-background">
                    <Check className="size-3" />
                  </span>
                )}
              </button>
            );
          })}
          {shown.length === 0 && (
            <p className="col-span-full py-4 text-center text-xs text-muted-foreground">Nenhum herói com “{search}”.</p>
          )}
        </div>
      )}
    </div>
  );
}
