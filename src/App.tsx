import { useCallback, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Activity,
  Crown,
  ExternalLink,
  Flame,
  HelpCircle,
  Radar,
  RefreshCw,
  Search,
  Shield,
  Shuffle,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import { toast, Toaster } from "sonner";
import {
  ProductTour,
  type ProductTourStep,
  type TourTabId,
} from "@/components/product-tour";
import { RadarPentagon } from "@/components/radar-pentagon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SCENARIO_MATCHES, SCENARIO_PLAYERS, SCENARIO_STATS } from "@/data/scenario";
import {
  fetchLiveOpenDotaMatch,
  fetchLiveOpenDotaPlayer,
  formatDuration,
  formatRankTier,
  type LiveOpenDotaMatch,
  type LiveOpenDotaProfile,
} from "@/lib/opendota";
import {
  balanceLobbyTeams,
  buildStandings,
  computeHeadToHead,
  sortStandings,
  type RankingSortKey,
} from "@/lib/ranking";
import { isSupabaseConfigured } from "@/lib/supabase";
import { cn } from "@/lib/utils";

export default function App() {
  const [activeTab, setActiveTab] = useState<TourTabId>("ranking");
  const [sortKey, setSortKey] = useState<RankingSortKey>("kda");
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(SCENARIO_PLAYERS[0].id);
  const [selectedMatchId, setSelectedMatchId] = useState<string>(SCENARIO_MATCHES[0].id);

  // Interactive Product Tour state — opens ONLY when user clicks "Dúvida"
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStartStep, setTourStartStep] = useState(0);

  const openTourAt = useCallback((stepIdx = 0) => {
    setTourStartStep(stepIdx);
    setTourOpen(true);
  }, []);

  // Head-to-head friend comparator
  const [friendA, setFriendA] = useState<string>(SCENARIO_PLAYERS[0].id);
  const [friendB, setFriendB] = useState<string>(SCENARIO_PLAYERS[2].id);

  // Live OpenDota API Player Lookup
  const [liveAccountInput, setLiveAccountInput] = useState("");
  const [liveProfile, setLiveProfile] = useState<LiveOpenDotaProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  // Live OpenDota API Match Lookup
  const [liveMatchInput, setLiveMatchInput] = useState("");
  const [liveMatch, setLiveMatch] = useState<LiveOpenDotaMatch | null>(null);
  const [loadingMatch, setLoadingMatch] = useState(false);

  // Smart Lobby Draw
  const [drawMode, setDrawMode] = useState<"balanced" | "random">("balanced");
  const [drawSeed, setDrawSeed] = useState(0);

  const closeTour = useCallback(() => {
    setTourOpen(false);
  }, []);

  const standings = useMemo(
    () => buildStandings(SCENARIO_PLAYERS, SCENARIO_MATCHES, SCENARIO_STATS),
    [],
  );
  const sortedStandings = useMemo(() => sortStandings(standings, sortKey), [standings, sortKey]);
  const mvpStanding = useMemo(() => sortStandings(standings, "kda")[0], [standings]);
  const topKiller = useMemo(() => sortStandings(standings, "kills")[0], [standings]);
  const topFarmer = useMemo(() => sortStandings(standings, "avgGpm")[0], [standings]);

  const currentStanding =
    standings.find((s) => s.player.id === selectedPlayerId) ?? standings[0];
  const currentMatch =
    SCENARIO_MATCHES.find((m) => m.id === selectedMatchId) ?? SCENARIO_MATCHES[0];

  const h2h = useMemo(
    () => computeHeadToHead(friendA, friendB, SCENARIO_MATCHES, SCENARIO_STATS),
    [friendA, friendB],
  );

  const lobbyDraw = useMemo(() => {
    void drawSeed;
    return balanceLobbyTeams(standings, drawMode);
  }, [standings, drawMode, drawSeed]);

  const runPlayerLookup = useCallback(async (accountIdStr: string) => {
    if (!accountIdStr.trim()) return;
    setLoadingProfile(true);
    try {
      const result = await fetchLiveOpenDotaPlayer(accountIdStr);
      setLiveProfile(result);
      toast.success(`Perfil OpenDota de ${result.personaName} carregado ao vivo!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao consultar OpenDota.");
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  async function handleLiveProfileLookup(e: React.FormEvent) {
    e.preventDefault();
    await runPlayerLookup(liveAccountInput);
  }

  async function handleLiveMatchLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!liveMatchInput.trim()) return;
    setLoadingMatch(true);
    try {
      const result = await fetchLiveOpenDotaMatch(liveMatchInput);
      setLiveMatch(result);
      toast.success(`Partida #${result.matchId} importada da OpenDota!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao buscar partida na OpenDota.");
    } finally {
      setLoadingMatch(false);
    }
  }

  function openFriendProfile(playerId: string) {
    setSelectedPlayerId(playerId);
    setLiveProfile(null);
    setActiveTab("profile");
  }

  const tourSteps: ProductTourStep[] = useMemo(
    () => [
      {
        id: "step-ranking",
        tab: "ranking",
        targetSelector: '[data-tour="leaderboard"]',
        badge: "Boas-vindas",
        title: "1. Classificação Geral & Perfis do X5",
        description:
          "Aqui fica o ranking atualizado da galera. Clique em qualquer jogador da lista para abrir o perfil vinculado à OpenDota com medalha, heróis e radar!",
        checklist: [
          "Use os botões no topo da tabela para ordenar por KDA, Vitórias, Abates ou GPM.",
          "Cada amigo fica vinculado pelo seu ID único do Dota 2 (Steam32).",
        ],
      },
      {
        id: "step-player-id",
        tab: "profile",
        targetSelector: '[data-tour="opendota-player-box"]',
        badge: "Seu ID Dota 2",
        title: "2. Como pegar o SEU ID para a OpenDota API",
        description:
          "Para vincular e puxar a análise real da sua conta sem erro, siga estes 3 passos simples dentro do Dota 2:",
        checklist: [
          "1º Ative no Dota 2: Configurações (Engrenagem) → Social → marque 'Expor dados públicos de partidas'.",
          "2º Copie seu Friend ID: clique no seu Avatar no canto superior esquerdo do Dota 2 e copie o número 'ID de Amigo' (ex: 106863163).",
          "3º Alternativa rápida: abra seu perfil no Dotabuff ou OpenDota e copie os números no fim da URL (/players/106863163).",
        ],
        quickActionLabel: "Testar agora com um ID real de exemplo (106863163)",
        onQuickAction: () => {
          setLiveAccountInput("106863163");
          void runPlayerLookup("106863163");
        },
      },
      {
        id: "step-match-id",
        tab: "matches",
        targetSelector: '[data-tour="opendota-match-box"]',
        badge: "ID da Partida",
        title: "3. Como copiar o ID da Partida (Match ID)",
        description:
          "Terminou o X5 com os amigos? Basta colar o número da partida no campo destacado para importar todo o placar pós-jogo:",
        checklist: [
          "No Dota 2: clique no seu Perfil → Histórico de Partidas → abra a partida → clique em 'Copiar ID da Partida' (10 dígitos).",
          "Partida recém-terminada: se os detalhes demorarem, peça o parse gratuito em opendota.com/request colando o ID.",
          "Atenção em Salas Privadas (Lobby com senha): partidas de lobby fechado sem ticket não são públicas na Valve — joguem em Grupo Normal/Ranked ou subam o replay!",
        ],
      },
      {
        id: "step-h2h",
        tab: "matches",
        targetSelector: '[data-tour="h2h-comparator"]',
        badge: "Com Amigos",
        title: "4. Descubra sua Melhor Dupla e seu Freguês",
        description:
          "Selecione dois amigos nos menus destacados para cruzar todas as partidas da temporada automaticamente.",
        checklist: [
          "Veja o Winrate quando vocês caem juntos no mesmo time (Radiant ou Dire).",
          "Confira o placar direto quando vocês jogam um contra o outro!",
        ],
      },
      {
        id: "step-draw",
        tab: "draw",
        targetSelector: '[data-tour="smart-draw-box"]',
        badge: "Lobby 5x5",
        title: "5. Sorteio Equilibrado antes do Jogo",
        description:
          "Chega de time apelão! Antes de criar o lobby, use o modo Balanceado para dividir os 10 amigos somando Medalha OpenDota + KDA.",
        checklist: [
          "O termômetro calcula a força dos dois lados buscando ~50% vs 50%.",
          "Você pode rever este Tour quando quiser clicando em 'Tour Guiado' no topo do site!",
        ],
      },
    ],
    [runPlayerLookup],
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Toaster richColors position="top-right" />

      {/* Guided Product Tour Overlay + Spotlight (opens only on Dúvida click) */}
      <ProductTour
        open={tourOpen}
        initialStepIndex={tourStartStep}
        steps={tourSteps}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onClose={closeTour}
      />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/20 text-primary ring-1 ring-primary/40">
              <Swords className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-extrabold tracking-wider">
                  DOTA X5 HUB
                </span>
                <Badge variant="gold">Season 1</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {isSupabaseConfigured
                  ? "Supabase Conectado · OpenDota Live"
                  : "Modo Cenário Interativo · OpenDota Live API Pronta"}
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "ranking", label: "Ranking & Mural", icon: Trophy },
                { id: "profile", label: "Perfil OpenDota", icon: Radar },
                { id: "matches", label: "Histórico & Amigos", icon: Activity },
                { id: "draw", label: "Sorteio 5x5", icon: Shuffle },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <Button
                  key={item.id}
                  size="sm"
                  variant={activeTab === item.id ? "default" : "ghost"}
                  onClick={() => setActiveTab(item.id)}
                >
                  <Icon className="size-4" />
                  {item.label}
                </Button>
              );
            })}

            <Button
              size="sm"
              variant="outline"
              onClick={() => openTourAt(0)}
              className="border-gold/40 text-gold hover:bg-gold/15 hover:text-gold"
            >
              <HelpCircle className="size-4" />
              Dúvida
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8">
        {/* ==================== TAB 1: RANKING & CHAMPIONS ==================== */}
        {activeTab === "ranking" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            {/* Hero Spotlight */}
            <section className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-primary/20 via-card to-background p-6 sm:p-10">
              <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
                <div className="max-w-2xl space-y-3">
                  <Badge variant="gold">Lobby Oficial entre Amigos · Zero Lovable Lock-in</Badge>
                  <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
                    Ranking, Rivalidades &amp; Telemetria OpenDota
                  </h1>
                  <p className="text-sm text-muted-foreground sm:text-base">
                    Clique em qualquer jogador da tabela para abrir o perfil vinculado à{" "}
                    <span className="font-semibold text-foreground">OpenDota API</span>. Se não
                    souber onde achar seu ID do Dota 2 ou o ID da partida, clique em{" "}
                    <strong>Dúvida</strong>!
                  </p>
                  <div className="pt-1">
                    <Button size="sm" variant="outline" onClick={() => openTourAt(0)}>
                      <HelpCircle className="size-4 text-gold" /> Dúvida (Como pegar os IDs?)
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl border border-border bg-background/70 px-4 py-3">
                    <div className="font-display text-2xl font-extrabold text-gold">
                      {SCENARIO_MATCHES.length}
                    </div>
                    <div className="text-xs text-muted-foreground">Partidas</div>
                  </div>
                  <div className="rounded-xl border border-border bg-background/70 px-4 py-3">
                    <div className="font-display text-2xl font-extrabold text-radiant">
                      {SCENARIO_PLAYERS.length}
                    </div>
                    <div className="text-xs text-muted-foreground">Amigos</div>
                  </div>
                  <div className="rounded-xl border border-border bg-background/70 px-4 py-3">
                    <div className="font-display text-2xl font-extrabold text-primary">100%</div>
                    <div className="text-xs text-muted-foreground">Steam32 Sync</div>
                  </div>
                </div>
              </div>
            </section>

            {/* KPI Highlights */}
            <div className="grid gap-4 sm:grid-cols-3">
              <Card>
                <CardContent className="p-5">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold">
                    <Crown className="size-4" /> MVP da Temporada (KDA)
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold">
                    {mvpStanding.player.nickname}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    KDA {mvpStanding.kda.toFixed(2)} · {mvpStanding.winrate}% Winrate
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-radiant">
                    <Flame className="size-4" /> Maior Abatedor
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold">
                    {topKiller.player.nickname}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {topKiller.kills} abates em {topKiller.games} jogos
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-aegis">
                    <Shield className="size-4" /> Máquina de Farm
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold">
                    {topFarmer.player.nickname}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {topFarmer.avgGpm} GPM médio · {topFarmer.player.signatureHero}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Interactive Leaderboard */}
            <Card data-tour="leaderboard" className="overflow-hidden">
              <CardHeader className="flex flex-col gap-3 border-b border-border sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Trophy className="size-5 text-gold" /> Classificação Geral X5
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Selecione um jogador para inspecionar sua análise individual na OpenDota
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { key: "kda", label: "Melhor KDA" },
                      { key: "wins", label: "Vitórias" },
                      { key: "kills", label: "Abates" },
                      { key: "avgGpm", label: "GPM Médio" },
                    ] as const
                  ).map((item) => (
                    <Button
                      key={item.key}
                      size="sm"
                      variant={sortKey === item.key ? "default" : "outline"}
                      onClick={() => setSortKey(item.key)}
                    >
                      {item.label}
                    </Button>
                  ))}
                </div>
              </CardHeader>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-background/60 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">Jogador (Steam32)</th>
                      <th className="px-4 py-3">Medalha</th>
                      <th className="px-4 py-3">Heróis no X5</th>
                      <th className="px-4 py-3 text-right">V / J</th>
                      <th className="px-4 py-3 text-right">K / D / A</th>
                      <th className="px-4 py-3 text-right">GPM</th>
                      <th className="px-4 py-3 text-right">KDA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {sortedStandings.map((row, idx) => (
                      <tr
                        key={row.player.id}
                        onClick={() => openFriendProfile(row.player.id)}
                        className="cursor-pointer transition-colors hover:bg-secondary/50"
                      >
                        <td
                          className={cn(
                            "px-4 py-3 font-display font-bold",
                            idx === 0
                              ? "text-gold"
                              : idx === 1
                                ? "text-foreground"
                                : "text-muted-foreground",
                          )}
                        >
                          {idx + 1}º
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-foreground">
                            {row.player.nickname}
                          </div>
                          <div className="font-mono text-xs text-muted-foreground">
                            ID #{row.player.dotaAccountId}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="gold">{formatRankTier(row.player.rankTier)}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {row.heroesPlayed.map((h) => (
                              <Badge key={h} variant="outline">
                                {h}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          {row.wins}/{row.games}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs">
                          {row.kills}/{row.deaths}/{row.assists}
                        </td>
                        <td className="px-4 py-3 text-right font-mono">{row.avgGpm}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-gold">
                          {row.kda.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </motion.div>
        )}

        {/* ==================== TAB 2: OPENDOTA PLAYER PROFILE ==================== */}
        {activeTab === "profile" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Live OpenDota Search Bar */}
            <Card data-tour="opendota-player-box">
              <CardContent className="p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-base font-bold">
                        Consultar Qualquer Conta Real na OpenDota API
                      </h2>
                      <button
                        type="button"
                        onClick={() => openTourAt(1)}
                        className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-gold/10 px-2.5 py-0.5 text-xs font-semibold text-gold hover:bg-gold/20 cursor-pointer"
                      >
                        <HelpCircle className="size-3.5" /> Dúvida: Como pegar meu ID?
                      </button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Cole o Friend ID / Steam32 de qualquer amigo (ex: 106863163) para puxar dados
                      reais direto da OpenDota!
                    </p>
                  </div>
                  <form onSubmit={handleLiveProfileLookup} className="flex w-full gap-2 sm:w-auto">
                    <Input
                      value={liveAccountInput}
                      onChange={(e) => setLiveAccountInput(e.target.value)}
                      placeholder="Steam32 ID (ex: 106863163)"
                      className="sm:w-56 font-mono"
                    />
                    <Button type="submit" disabled={loadingProfile}>
                      <Search className="size-4" />
                      {loadingProfile ? "Buscando..." : "Analisar ID"}
                    </Button>
                  </form>
                </div>
              </CardContent>
            </Card>

            {/* Scenario Friends Selector */}
            <div className="flex flex-wrap gap-1.5">
              {SCENARIO_PLAYERS.map((p) => (
                <Button
                  key={p.id}
                  size="sm"
                  variant={!liveProfile && selectedPlayerId === p.id ? "default" : "outline"}
                  onClick={() => {
                    setLiveProfile(null);
                    setSelectedPlayerId(p.id);
                  }}
                >
                  {p.nickname}
                </Button>
              ))}
            </div>

            {/* Profile Card */}
            {liveProfile ? (
              <Card>
                <CardHeader className="border-b border-border">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      {liveProfile.avatarUrl ? (
                        <img
                          src={liveProfile.avatarUrl}
                          alt={liveProfile.personaName}
                          className="size-16 rounded-xl border border-gold/40 object-cover"
                        />
                      ) : (
                        <div className="flex size-16 items-center justify-center rounded-xl bg-primary/20 font-display text-xl font-bold">
                          OD
                        </div>
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle className="text-2xl">{liveProfile.personaName}</CardTitle>
                          <Badge variant="gold">{liveProfile.medalLabel}</Badge>
                          <Badge variant="radiant">OpenDota Live</Badge>
                        </div>
                        <p className="mt-1 font-mono text-xs text-muted-foreground">
                          Steam32 #{liveProfile.accountId} · {liveProfile.wins}V -{" "}
                          {liveProfile.losses}D ({liveProfile.winrate}% WR)
                        </p>
                      </div>
                    </div>
                    <a
                      href={`https://www.opendota.com/players/${liveProfile.accountId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold hover:underline"
                    >
                      Abrir na OpenDota <ExternalLink className="size-3.5" />
                    </a>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-6 pt-6 lg:grid-cols-2">
                  <div className="rounded-xl border border-border bg-background/50 p-4">
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Pentágono das Últimas 20 Partidas (GPM {liveProfile.recentGpm} / KDA{" "}
                      {liveProfile.recentKda})
                    </h4>
                    <RadarPentagon radar={liveProfile.radar} />
                  </div>
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Top 5 Heróis Mais Jogados na Conta
                    </h4>
                    {liveProfile.topHeroes.map((h) => (
                      <div
                        key={h.heroId}
                        className="flex items-center justify-between rounded-lg border border-border bg-background/50 px-3.5 py-2.5 text-sm"
                      >
                        <span className="font-semibold">{h.heroName}</span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {h.games} jogos ·{" "}
                          <strong className="text-radiant">{h.winrate}% WR</strong>
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader className="border-b border-border">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="flex size-16 items-center justify-center rounded-xl border border-gold/40 bg-primary/20 font-display text-xl font-extrabold text-gold">
                        {currentStanding.player.nickname.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle className="text-2xl">
                            {currentStanding.player.nickname}
                          </CardTitle>
                          <Badge variant="gold">
                            {formatRankTier(currentStanding.player.rankTier)}
                          </Badge>
                          <Badge variant="outline">{currentStanding.player.primaryRole}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {currentStanding.player.description}
                        </p>
                        <p className="mt-1 font-mono text-xs text-gold">
                          OpenDota ID #{currentStanding.player.dotaAccountId} · Herói Assinatura:{" "}
                          {currentStanding.player.signatureHero}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg border border-border bg-background px-3 py-2">
                        <div className="font-mono text-base font-bold text-radiant">
                          {currentStanding.winrate}%
                        </div>
                        <div className="text-xs text-muted-foreground">WR X5</div>
                      </div>
                      <div className="rounded-lg border border-border bg-background px-3 py-2">
                        <div className="font-mono text-base font-bold text-gold">
                          {currentStanding.kda.toFixed(2)}
                        </div>
                        <div className="text-xs text-muted-foreground">KDA X5</div>
                      </div>
                      <div className="rounded-lg border border-border bg-background px-3 py-2">
                        <div className="font-mono text-base font-bold">
                          {currentStanding.avgGpm}
                        </div>
                        <div className="text-xs text-muted-foreground">GPM Méd.</div>
                      </div>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="grid gap-6 pt-6 lg:grid-cols-2">
                  <div className="rounded-xl border border-border bg-background/50 p-4">
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Pentágono de Estilo (OpenDota Profile)
                    </h4>
                    <RadarPentagon radar={currentStanding.player.radar} />
                  </div>

                  <div className="space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Heróis Mais Jogados na OpenDota
                    </h4>
                    {currentStanding.player.odTopHeroes.map((h) => (
                      <div
                        key={h.name}
                        className="flex items-center justify-between rounded-lg border border-border bg-background/50 px-4 py-3 text-sm"
                      >
                        <div>
                          <div className="font-semibold">{h.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {h.games} partidas ranqueadas/pubs
                          </div>
                        </div>
                        <Badge variant="radiant">{h.winrate}% WR</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </motion.div>
        )}

        {/* ==================== TAB 3: MATCH HISTORY & FRIENDS ==================== */}
        {activeTab === "matches" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Interactive Friend Synergy & Rivalry */}
            <Card data-tour="h2h-comparator">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="size-5 text-gold" /> Sinergia de Dupla vs. Rivalidade entre
                  Amigos
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Cruze dois amigos para ver o aproveitamento jogando juntos no mesmo time ou em
                  lados opostos
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={friendA}
                    onChange={(e) => setFriendA(e.target.value)}
                    className="h-9 rounded-lg border border-border bg-background px-3 text-sm font-semibold"
                  >
                    {SCENARIO_PLAYERS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nickname} ({formatRankTier(p.rankTier)})
                      </option>
                    ))}
                  </select>
                  <select
                    value={friendB}
                    onChange={(e) => setFriendB(e.target.value)}
                    className="h-9 rounded-lg border border-border bg-background px-3 text-sm font-semibold"
                  >
                    {SCENARIO_PLAYERS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nickname} ({formatRankTier(p.rankTier)})
                      </option>
                    ))}
                  </select>
                </div>

                {friendA === friendB ? (
                  <p className="text-xs text-gold">
                    Escolha dois jogadores diferentes para comparar o histórico!
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-border bg-background/60 p-4">
                      <p className="text-xs font-bold uppercase text-radiant">
                        Jogando no Mesmo Time (Dupla)
                      </p>
                      <p className="mt-1 font-display text-2xl font-bold">
                        {h2h.togetherWins}V - {h2h.togetherGames - h2h.togetherWins}D (
                        {h2h.togetherWinrate}%)
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Em {h2h.togetherGames} partidas lado a lado
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-background/60 p-4">
                      <p className="text-xs font-bold uppercase text-dire">
                        Jogando Contra (Confronto Direto)
                      </p>
                      <p className="mt-1 font-display text-2xl font-bold">
                        {h2h.aWinsVersusB} x {h2h.bWinsVersusA}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Em {h2h.versusGames} confrontos Radiant vs Dire
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Live OpenDota Match Importer */}
            <Card data-tour="opendota-match-box">
              <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-bold">
                      Importar / Inspecionar Partida Real pelo Match ID
                    </h3>
                    <button
                      type="button"
                      onClick={() => openTourAt(2)}
                      className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-gold/10 px-2.5 py-0.5 text-xs font-semibold text-gold hover:bg-gold/20 cursor-pointer"
                    >
                      <HelpCircle className="size-3.5" /> Dúvida: Onde pego o Match ID?
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    No Dota 2: Perfil → Histórico → abra a partida → clique em{" "}
                    <strong>Copiar ID da Partida</strong> e cole aqui!
                  </p>
                </div>
                <form onSubmit={handleLiveMatchLookup} className="flex w-full gap-2 sm:w-auto">
                  <Input
                    value={liveMatchInput}
                    onChange={(e) => setLiveMatchInput(e.target.value)}
                    placeholder="Match ID do Dota 2"
                    className="sm:w-52 font-mono"
                  />
                  <Button type="submit" disabled={loadingMatch}>
                    <Search className="size-4" />
                    {loadingMatch ? "Importando..." : "Buscar Partida"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {liveMatch && (
              <Card>
                <CardHeader className="border-b border-border">
                  <CardTitle>
                    OpenDota Match #{liveMatch.matchId} · {liveMatch.radiantScore} x{" "}
                    {liveMatch.direScore} ({formatDuration(liveMatch.durationSec)})
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-border text-muted-foreground">
                        <tr>
                          <th className="p-2">Time</th>
                          <th className="p-2">Jogador</th>
                          <th className="p-2">Herói</th>
                          <th className="p-2">K/D/A</th>
                          <th className="p-2">GPM/XPM</th>
                          <th className="p-2">Dano</th>
                          <th className="p-2">Destaque</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {liveMatch.players.map((p) => (
                          <tr key={p.slot}>
                            <td
                              className={cn(
                                "p-2 font-bold uppercase",
                                p.team === "radiant" ? "text-radiant" : "text-dire",
                              )}
                            >
                              {p.team}
                            </td>
                            <td className="p-2 font-semibold">{p.personaName}</td>
                            <td className="p-2">{p.heroName}</td>
                            <td className="p-2 font-mono">
                              {p.kills}/{p.deaths}/{p.assists}
                            </td>
                            <td className="p-2 font-mono">
                              {p.gpm}/{p.xpm}
                            </td>
                            <td className="p-2 font-mono">
                              {(p.heroDamage / 1000).toFixed(1)}k
                            </td>
                            <td className="p-2 text-gold font-semibold">{p.badge ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Scenario Match Selector & Post-Game Scoreboard */}
            <Card>
              <CardHeader className="flex flex-col gap-3 border-b border-border sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>{currentMatch.title}</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Match #{currentMatch.externalMatchId} · Data {currentMatch.playedAt} · Duração{" "}
                    {formatDuration(currentMatch.durationSec)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SCENARIO_MATCHES.map((m) => (
                    <Button
                      key={m.id}
                      size="sm"
                      variant={selectedMatchId === m.id ? "default" : "outline"}
                      onClick={() => setSelectedMatchId(m.id)}
                    >
                      #{m.externalMatchId.slice(-4)} ({m.playedAt.slice(5)})
                    </Button>
                  ))}
                </div>
              </CardHeader>

              <CardContent className="space-y-6 pt-6">
                {(["radiant", "dire"] as const).map((team) => {
                  const rows = SCENARIO_STATS.filter(
                    (s) => s.matchId === currentMatch.id && s.team === team,
                  );
                  const maxDamage = Math.max(
                    ...SCENARIO_STATS.filter((s) => s.matchId === currentMatch.id).map(
                      (s) => s.heroDamage,
                    ),
                  );

                  return (
                    <div key={team} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            "font-display text-sm font-extrabold uppercase tracking-wider",
                            team === "radiant" ? "text-radiant" : "text-dire",
                          )}
                        >
                          {team === "radiant" ? "🌲 Radiant" : "🌋 Dire"}{" "}
                          {currentMatch.winner === team && "· 🏆 Vitória"}
                        </span>
                        <span className="font-mono text-sm font-bold">
                          {team === "radiant"
                            ? currentMatch.radiantScore
                            : currentMatch.direScore}{" "}
                          Abates
                        </span>
                      </div>

                      <div className="overflow-x-auto rounded-xl border border-border">
                        <table className="w-full text-left text-xs sm:text-sm">
                          <thead className="border-b border-border bg-background/60 text-xs text-muted-foreground">
                            <tr>
                              <th className="px-3 py-2">Amigo</th>
                              <th className="px-3 py-2">Herói</th>
                              <th className="px-3 py-2">K/D/A</th>
                              <th className="px-3 py-2">GPM</th>
                              <th className="px-3 py-2">Dano</th>
                              <th className="px-3 py-2">Build Final</th>
                              <th className="px-3 py-2">Badge</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {rows.map((r) => {
                              const p = SCENARIO_PLAYERS.find((x) => x.id === r.playerId);
                              const pct = Math.round((r.heroDamage / maxDamage) * 100);
                              return (
                                <tr key={r.playerId}>
                                  <td className="px-3 py-2.5 font-semibold">
                                    <button
                                      type="button"
                                      onClick={() => openFriendProfile(r.playerId)}
                                      className="inline-flex items-center gap-1 hover:text-gold cursor-pointer"
                                    >
                                      {p?.nickname}
                                      {r.isCaptain && <Crown className="size-3.5 text-gold" />}
                                    </button>
                                  </td>
                                  <td className="px-3 py-2.5">{r.heroName}</td>
                                  <td className="px-3 py-2.5 font-mono">
                                    {r.kills}/{r.deaths}/{r.assists}
                                  </td>
                                  <td className="px-3 py-2.5 font-mono">{r.gpm}</td>
                                  <td className="px-3 py-2.5 min-w-[120px]">
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono text-xs">
                                        {(r.heroDamage / 1000).toFixed(1)}k
                                      </span>
                                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                                        <div
                                          className={cn(
                                            "h-full rounded-full",
                                            team === "radiant" ? "bg-radiant" : "bg-dire",
                                          )}
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-3 py-2.5 text-xs text-muted-foreground">
                                    {r.items.join(" · ")}
                                  </td>
                                  <td className="px-3 py-2.5 text-xs font-bold text-gold">
                                    {r.badge ?? "—"}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* ==================== TAB 4: SMART 5V5 LOBBY DRAW ==================== */}
        {activeTab === "draw" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <Card data-tour="smart-draw-box">
              <CardHeader className="flex flex-col gap-3 border-b border-border sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Shuffle className="size-5 text-gold" /> Sorteio Inteligente 5x5 (MMR OpenDota
                    + KDA X5)
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Equilibra os 10 amigos automaticamente ou sorteia de forma 100% aleatória
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant={drawMode === "balanced" ? "default" : "outline"}
                    onClick={() => setDrawMode("balanced")}
                  >
                    ⚖️ Balanceado
                  </Button>
                  <Button
                    size="sm"
                    variant={drawMode === "random" ? "default" : "outline"}
                    onClick={() => setDrawMode("random")}
                  >
                    🎲 Aleatório
                  </Button>
                  <Button size="sm" variant="radiant" onClick={() => setDrawSeed((s) => s + 1)}>
                    <RefreshCw className="size-4" /> Sortear Novamente
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-6 pt-6">
                {/* Win Probability Meter */}
                <div className="space-y-2 rounded-xl border border-border bg-background/60 p-4">
                  <div className="flex justify-between text-xs font-bold uppercase">
                    <span className="text-radiant">
                      Radiant · {lobbyDraw.radiantWinProb}% Equilíbrio
                    </span>
                    <span className="text-dire">
                      Dire · {(100 - lobbyDraw.radiantWinProb).toFixed(1)}% Equilíbrio
                    </span>
                  </div>
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-secondary">
                    <div
                      className="bg-radiant transition-all"
                      style={{ width: `${lobbyDraw.radiantWinProb}%` }}
                    />
                    <div
                      className="bg-dire transition-all"
                      style={{ width: `${100 - lobbyDraw.radiantWinProb}%` }}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {(
                    [
                      { key: "radiant", title: "🌲 Time Radiant", rows: lobbyDraw.radiant },
                      { key: "dire", title: "🌋 Time Dire", rows: lobbyDraw.dire },
                    ] as const
                  ).map((side) => (
                    <div
                      key={side.key}
                      className="space-y-3 rounded-xl border border-border bg-background/50 p-4"
                    >
                      <h3
                        className={cn(
                          "font-display text-lg font-bold",
                          side.key === "radiant" ? "text-radiant" : "text-dire",
                        )}
                      >
                        {side.title}
                      </h3>
                      <div className="space-y-2">
                        {side.rows.map((s, idx) => (
                          <div
                            key={s.player.id}
                            className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-sm"
                          >
                            <span className="flex items-center gap-2 font-semibold">
                              {idx === 0 && <Crown className="size-4 text-gold" />}
                              {s.player.nickname}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground">
                                {s.player.primaryRole.split("·")[0]}
                              </span>
                              <Badge variant="gold">{formatRankTier(s.player.rankTier)}</Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </main>
    </div>
  );
}
