import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, HelpCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface TourStep {
  id: string;
  hashRoute: string;
  targetSelector: string;
  badge: string;
  title: string;
  description: string;
  checklist: string[];
}

interface SpotlightRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: "ranking",
    hashRoute: "#/",
    targetSelector: '[data-tour="ranking-section"]',
    badge: "Ranking & Mural",
    title: "1. Acompanhe o Ranking do X5",
    description:
      "Aqui ficam os campeões da última partida, destaques e classificação geral. Clique no nome ou foto de qualquer jogador para ver a ficha completa dele na OpenDota!",
    checklist: [
      "Alterne entre Mais abates, Mais mortes, Melhor KDA e Mais vitórias.",
      "Tudo é calculado automaticamente das partidas salvas no mural.",
    ],
  },
  {
    id: "player-id",
    hashRoute: "#/jogadores",
    targetSelector: '[data-tour="players-header"]',
    badge: "ID do Jogador",
    title: "2. Como pegar o SEU ID do Dota 2 (Friend ID)",
    description:
      "Ao cadastrar um jogador, informar o ID de Amigo liga ele às partidas automaticamente e puxa medalha e top heróis da OpenDota:",
    checklist: [
      "1º Libere no Dota 2: Configurações (Engrenagem) → Social → ative 'Expor dados públicos de partidas'.",
      "2º Copie o ID: no Dota 2, clique no seu Avatar (topo esquerdo) e copie o número 'ID de Amigo' (ex.: 106863163).",
      "3º Ou pegue pelo link do seu perfil na OpenDota / Dotabuff (/players/106863163).",
    ],
  },
  {
    id: "match-id",
    hashRoute: "#/partidas",
    targetSelector: '[data-tour="matches-section"]',
    badge: "ID da Partida",
    title: "3. Como pegar o Match ID da Partida",
    description:
      "Terminou o X5 com os amigos? Basta colar o Match ID (ou o link da partida na OpenDota) para importar o placar completo:",
    checklist: [
      "No Dota 2: Perfil → Partidas recentes → clique na partida → clique em 'Copiar ID da Partida' (10 dígitos).",
      "Quem já tiver o ID do Dota cadastrado é vinculado ao seu slot sozinho!",
      "Partida acabou agora e ainda não carregou? Peça o parse grátis em opendota.com/request.",
    ],
  },
];

export function ProductTour({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState({ w: 1280, h: 800 });

  const currentStep = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];

  const measureTarget = useCallback(() => {
    if (!open || !currentStep) return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    const el = document.querySelector(currentStep.targetSelector);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 10;
    setRect({
      x: Math.max(8, r.left - pad),
      y: Math.max(8, r.top - pad),
      width: Math.min(window.innerWidth - 16, r.width + pad * 2),
      height: r.height + pad * 2,
    });
  }, [open, currentStep]);

  useEffect(() => {
    if (open) setStepIndex(0);
  }, [open]);

  useEffect(() => {
    if (!open || !currentStep) return;
    if ((window.location.hash || "#/") !== currentStep.hashRoute) {
      window.location.hash = currentStep.hashRoute;
    }
    const t = window.setTimeout(() => {
      const el = document.querySelector(currentStep.targetSelector);
      if (el && typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      measureTarget();
      window.setTimeout(measureTarget, 260);
    }, 100);
    return () => window.clearTimeout(t);
  }, [open, stepIndex, currentStep, measureTarget]);

  useEffect(() => {
    if (!open) return;
    const onResize = () => measureTarget();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && stepIndex < TOUR_STEPS.length - 1) setStepIndex((i) => i + 1);
      if (e.key === "ArrowLeft" && stepIndex > 0) setStepIndex((i) => i - 1);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, stepIndex, measureTarget, onClose]);

  if (!open || !currentStep) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const cardWidth = Math.min(420, viewport.w - 24);
  let cardTop = Math.max(24, viewport.h / 2 - 150);
  let cardLeft = Math.max(12, viewport.w / 2 - cardWidth / 2);

  if (rect) {
    const spaceBelow = viewport.h - (rect.y + rect.height);
    if (spaceBelow >= 280) {
      cardTop = rect.y + rect.height + 16;
    } else if (rect.y >= 280) {
      cardTop = Math.max(16, rect.y - 270);
    } else {
      cardTop = Math.max(16, Math.min(viewport.h - 300, rect.y + 16));
    }
    cardLeft = Math.max(
      12,
      Math.min(viewport.w - cardWidth - 12, rect.x + rect.width / 2 - cardWidth / 2),
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tour de Dúvidas X5"
      className="fixed inset-0 z-50 pointer-events-none"
    >
      {rect ? (
        <>
          <div
            className="fixed left-0 right-0 top-0 bg-black/80 backdrop-blur-[2px] pointer-events-auto"
            style={{ height: `${rect.y}px` }}
          />
          <div
            className="fixed bottom-0 left-0 right-0 bg-black/80 backdrop-blur-[2px] pointer-events-auto"
            style={{ top: `${rect.y + rect.height}px` }}
          />
          <div
            className="fixed left-0 bg-black/80 backdrop-blur-[2px] pointer-events-auto"
            style={{ top: `${rect.y}px`, width: `${rect.x}px`, height: `${rect.height}px` }}
          />
          <div
            className="fixed right-0 bg-black/80 backdrop-blur-[2px] pointer-events-auto"
            style={{
              top: `${rect.y}px`,
              left: `${rect.x + rect.width}px`,
              height: `${rect.height}px`,
            }}
          />
          <div
            className="fixed rounded-lg ring-2 ring-gold shadow-[0_0_28px_rgba(229,184,66,0.45)] pointer-events-none transition-all duration-200"
            style={{
              top: `${rect.y}px`,
              left: `${rect.x}px`,
              width: `${rect.width}px`,
              height: `${rect.height}px`,
            }}
          >
            <span className="absolute -right-2.5 -top-2.5 flex size-5 items-center justify-center">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-gold opacity-75" />
              <span className="relative inline-flex size-3 rounded-full bg-gold ring-2 ring-background" />
            </span>
          </div>
        </>
      ) : (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-[2px] pointer-events-auto" />
      )}

      <div
        style={{ top: `${cardTop}px`, left: `${cardLeft}px`, width: `${cardWidth}px` }}
        className="fixed z-50 rounded-xl border border-gold/50 bg-card p-5 text-card-foreground shadow-2xl pointer-events-auto"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/15 px-2.5 py-0.5 text-xs font-bold text-gold">
            <HelpCircle className="size-3.5" /> {currentStep.badge} · Passo {stepIndex + 1}/
            {TOUR_STEPS.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar dúvida"
            className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <h3 className="mt-3 font-display text-lg font-bold">{currentStep.title}</h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {currentStep.description}
        </p>

        <ul className="mt-3 space-y-1.5 rounded-lg border border-border bg-background/70 p-3 text-xs">
          {currentStep.checklist.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-radiant" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
          <div className="flex gap-1.5">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Passo ${idx + 1}`}
                onClick={() => setStepIndex(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === stepIndex ? "w-5 bg-gold" : "w-2 bg-secondary"
                }`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            {!isFirst && (
              <Button size="sm" variant="outline" onClick={() => setStepIndex((i) => i - 1)}>
                <ArrowLeft className="size-3.5" /> Voltar
              </Button>
            )}
            {isLast ? (
              <Button size="sm" onClick={onClose}>
                Entendi!
              </Button>
            ) : (
              <Button size="sm" onClick={() => setStepIndex((i) => i + 1)}>
                Próximo <ArrowRight className="size-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
