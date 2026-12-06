import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, ImageOff } from "lucide-react";
import { Panel } from "@/components/broadcast/Panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useHeroes, useX5Mutation } from "@/lib/hooks";
import { heroBackgroundUrl, heroKey, imageLabel, imageUrl, PLAYER_IMAGES } from "@/lib/images";
import { fetchPlayerSummary, parseAccountId } from "@/lib/opendota";
import { store, type Player, type PlayerInput } from "@/lib/store";
import { cn } from "@/lib/utils";

const TILE = "relative cursor-pointer overflow-hidden rounded-sm border border-input bg-secondary";
const TILE_ON = "border-gold ring-2 ring-gold";

/** Ficha de cadastro/edição do jogador (só o organizador vê). */
export function PlayerForm({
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
          toast.success(player ? "Salvo!" : `${name} entrou no X5!`);
          onDone();
        },
        onError: (err) => toast.error(err.message),
      },
    );
  }

  return (
    <Panel as="section" tone="gold" edge="gold" chamfer="lg" className="mt-6" aria-labelledby="ficha-titulo">
      <form onSubmit={submit} className="space-y-6 p-4 pl-5 sm:p-6 sm:pl-7">
        <header>
          <p className="label-caps text-gold">{player ? "Editar ficha" : "Nova ficha"}</p>
          <h2 id="ficha-titulo" className="font-display text-3xl font-bold uppercase leading-none tracking-wide">
            {player ? player.nickname : "Novo jogador"}
          </h2>
        </header>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5 text-sm">
            <span className="label-caps text-foreground">Apelido *</span>
            <Input value={nickname} maxLength={40} onChange={(e) => setNickname(e.target.value)} placeholder="Ex.: Giandonha" />
          </label>
          <div className="space-y-1.5 text-sm">
            <label htmlFor="dota-id" className="label-caps block text-foreground">
              ID do Dota (Friend ID)
            </label>
            <div className="flex gap-2">
              <Input
                id="dota-id"
                value={dotaId}
                inputMode="numeric"
                onChange={(e) => {
                  setDotaId(e.target.value);
                  setChecked(null);
                }}
                placeholder="Ex.: 106863163"
              />
              <Button type="button" variant="outline" onClick={checkId} disabled={checking || !dotaId.trim()}>
                {checking ? "Testando…" : "Testar"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {checked ? (
                <span className="text-radiant">Achei: {checked}</span>
              ) : (
                "No Dota: clique no seu avatar e copie o 'ID de amigo'. Serve pra ligar o jogador às partidas."
              )}
            </p>
          </div>
          <label className="block space-y-1.5 text-sm sm:col-span-2">
            <span className="label-caps text-foreground">Descrição</span>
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
          <p className="label-caps text-foreground">Imagem</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            <button
              type="button"
              aria-pressed={photo === null}
              onClick={() => setPhoto(null)}
              className={cn(
                TILE,
                "flex aspect-square flex-col items-center justify-center gap-1 border-dashed text-xs text-muted-foreground",
                photo === null && cn(TILE_ON, "text-gold"),
              )}
            >
              <ImageOff aria-hidden className="size-5" /> Sem imagem
            </button>
            {PLAYER_IMAGES.map((file) => (
              <button
                key={file}
                type="button"
                title={imageLabel(file)}
                aria-pressed={photo === file}
                onClick={() => setPhoto(file)}
                className={cn(TILE, "aspect-square", photo === file && TILE_ON)}
              >
                <img src={imageUrl(file)!} alt={imageLabel(file)} loading="lazy" className="size-full object-cover" />
                {photo === file && (
                  <span className="absolute right-1 top-1 rounded-full bg-gold p-0.5 text-gold-foreground">
                    <Check aria-hidden className="size-3" />
                  </span>
                )}
                {usedBy.has(file) && (
                  <span className="absolute inset-x-0 bottom-0 truncate bg-background px-1 text-[10px]">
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

        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="lg" disabled={save.isPending}>
            {save.isPending ? "Salvando…" : "Salvar"}
          </Button>
          <Button type="button" size="lg" variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        </div>
      </form>
    </Panel>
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
        <p className="label-caps text-foreground">
          Herói da zoeira{" "}
          <span className="text-muted-foreground">
            · {value ? <span className="text-gold">{selected?.name ?? value}</span> : "nenhum"}
          </span>
        </p>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar herói…"
          aria-label="Buscar herói"
          className="w-full sm:w-56"
        />
      </div>

      {isLoading ? (
        <p className="text-xs text-muted-foreground">Carregando heróis…</p>
      ) : list.length === 0 ? (
        // OpenDota fora do ar: deixa escrever, pra não travar o cadastro.
        <Input value={value} maxLength={40} onChange={(e) => onChange(e.target.value)} placeholder="Ex.: Pudge" aria-label="Herói da zoeira" />
      ) : (
        <div className="grid max-h-80 grid-cols-4 gap-2 overflow-y-auto border border-border p-2 sm:grid-cols-8">
          <button
            type="button"
            aria-pressed={!value}
            onClick={() => onChange("")}
            className={cn(
              TILE,
              "flex aspect-[3/4] min-h-11 flex-col items-center justify-center gap-1 border-dashed text-[11px] text-muted-foreground",
              !value && cn(TILE_ON, "text-gold"),
            )}
          >
            <ImageOff aria-hidden className="size-4" /> Nenhum
          </button>
          {value && !selected && (
            // Valor antigo que não é um herói (ex.: "Todos os heróis"): mantém selecionável.
            <button
              type="button"
              aria-pressed
              className={cn(TILE, TILE_ON, "flex aspect-[3/4] items-center justify-center p-1 text-center text-[11px] text-gold")}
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
                aria-pressed={isSel}
                onClick={() => onChange(h.name)}
                className={cn(TILE, "group aspect-[3/4] min-h-11", isSel && TILE_ON)}
              >
                {(bg ?? h.img) && (
                  <img
                    src={bg ?? h.img!}
                    alt=""
                    loading="lazy"
                    className={cn("size-full object-cover transition group-hover:scale-105", bg ? "object-top" : "")}
                  />
                )}
                <span className="absolute inset-x-0 bottom-0 truncate bg-black/80 px-1 py-0.5 text-[11px] text-white">
                  {h.name}
                </span>
                {isSel && (
                  <span className="absolute right-1 top-1 rounded-full bg-gold p-0.5 text-gold-foreground">
                    <Check aria-hidden className="size-3" />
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
