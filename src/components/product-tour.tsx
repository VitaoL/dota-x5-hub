import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Sparkles,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export type TourTabId = "ranking" | "profile" | "matches" | "draw";

export interface ProductTourStep {
  id: string;
  tab: TourTabId;
  targetSelector: string;
  badge: string;
  title: string;
  description: string;
  checklist: string[];
  quickActionLabel?: string;
  onQuickAction?: () => void;
}

interface SpotlightRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ProductTourProps {
  open: boolean;
  initialStepIndex?: number;
  steps: ProductTourStep[];
  activeTab: TourTabId;
  onSelectTab: (tab: TourTabId) => void;
  onClose: () => void;
}

export function ProductTour({
  open,
  initialStepIndex = 0,
  steps,
  activeTab,
  onSelectTab,
  onClose,
}: ProductTourProps) {
  const [stepIndex, setStepIndex] = useState(initialStepIndex);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState({ w: 1280, h: 800 });

  const currentStep = steps[stepIndex] ?? steps[0];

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

  // Jump to requested step when opened
  useEffect(() => {
    if (open) {
      setStepIndex(initialStepIndex);
    }
  }, [open, initialStepIndex]);

  // Switch tab automatically if step belongs to another tab, then scroll & measure
  useEffect(() => {
    if (!open || !currentStep) return;

    if (activeTab !== currentStep.tab) {
      onSelectTab(currentStep.tab);
    }

    const timer = window.setTimeout(() => {
      const el = document.querySelector(currentStep.targetSelector);
      if (el && typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      measureTarget();
      // Re-measure after smooth scroll settles
      window.setTimeout(measureTarget, 280);
    }, 90);

    return () => window.clearTimeout(timer);
  }, [open, stepIndex, currentStep, activeTab, onSelectTab, measureTarget]);

  // Keep spotlight synced on scroll & resize & keyboard navigation
  useEffect(() => {
    if (!open) return;

    const handleUpdate = () => measureTarget();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && stepIndex < steps.length - 1) {
        setStepIndex((i) => i + 1);
      }
      if (e.key === "ArrowLeft" && stepIndex > 0) {
        setStepIndex((i) => i - 1);
      }
    };

    window.addEventListener("resize", handleUpdate);
    window.addEventListener("scroll", handleUpdate, true);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("resize", handleUpdate);
      window.removeEventListener("scroll", handleUpdate, true);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, stepIndex, steps.length, measureTarget, onClose]);

  if (!open || !currentStep) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  // Compute smart tooltip coordinates so it never clips off-screen
  const cardWidth = Math.min(430, viewport.w - 24);
  let cardTop = Math.max(24, viewport.h / 2 - 150);
  let cardLeft = Math.max(12, viewport.w / 2 - cardWidth / 2);

  if (rect) {
    const spaceBelow = viewport.h - (rect.y + rect.height);
    const spaceAbove = rect.y;
    if (spaceBelow >= 290) {
      cardTop = rect.y + rect.height + 18;
    } else if (spaceAbove >= 290) {
      cardTop = Math.max(16, rect.y - 285);
    } else {
      cardTop = Math.max(16, Math.min(viewport.h - 310, rect.y + 16));
    }
    cardLeft = Math.max(
      12,
      Math.min(viewport.w - cardWidth - 12, rect.x + rect.width / 2 - cardWidth / 2),
    );
  }

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tour Guiado Dota X5 Hub"
        className="fixed inset-0 z-50 pointer-events-none"
      >
        {/* 4 Darkened Overlay Panels around the Spotlight Hole (keeps target 100% clickable!) */}
        {rect ? (
          <>
            {/* Top */}
            <div
              className="fixed left-0 right-0 top-0 bg-black/80 backdrop-blur-[2px] pointer-events-auto transition-all duration-200"
              style={{ height: `${rect.y}px` }}
            />
            {/* Bottom */}
            <div
              className="fixed bottom-0 left-0 right-0 bg-black/80 backdrop-blur-[2px] pointer-events-auto transition-all duration-200"
              style={{ top: `${rect.y + rect.height}px` }}
            />
            {/* Left */}
            <div
              className="fixed left-0 bg-black/80 backdrop-blur-[2px] pointer-events-auto transition-all duration-200"
              style={{
                top: `${rect.y}px`,
                width: `${rect.x}px`,
                height: `${rect.height}px`,
              }}
            />
            {/* Right */}
            <div
              className="fixed right-0 bg-black/80 backdrop-blur-[2px] pointer-events-auto transition-all duration-200"
              style={{
                top: `${rect.y}px`,
                left: `${rect.x + rect.width}px`,
                height: `${rect.height}px`,
              }}
            />

            {/* Glowing Spotlight Ring & Pulsing Hotspot Beacon */}
            <motion.div
              layout
              transition={{ type: "spring", stiffness: 320, damping: 30 }}
              className="fixed rounded-xl ring-2 ring-gold shadow-[0_0_32px_rgba(229,184,66,0.45)] pointer-events-none"
              style={{
                top: `${rect.y}px`,
                left: `${rect.x}px`,
                width: `${rect.width}px`,
                height: `${rect.height}px`,
              }}
            >
              {/* Hotspot Pulse Dot */}
              <span className="absolute -right-2.5 -top-2.5 flex size-6 items-center justify-center">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-gold opacity-75" />
                <span className="relative inline-flex size-3.5 rounded-full bg-gold ring-2 ring-background" />
              </span>
            </motion.div>
          </>
        ) : (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-[2px] pointer-events-auto" />
        )}

        {/* Tour Step Popover Card */}
        <motion.div
          key={currentStep.id}
          initial={{ opacity: 0, y: 8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.18 }}
          style={{
            top: `${cardTop}px`,
            left: `${cardLeft}px`,
            width: `${cardWidth}px`,
          }}
          className="fixed z-50 rounded-2xl border border-gold/50 bg-card p-5 text-card-foreground shadow-2xl pointer-events-auto"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge variant="gold">
                <Compass className="size-3.5" /> {currentStep.badge}
              </Badge>
              <span className="font-mono text-xs text-muted-foreground">
                Passo {stepIndex + 1} de {steps.length}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar tour guiado"
              className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>

          <h3 className="mt-3 font-display text-lg font-bold text-foreground">
            {currentStep.title}
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {currentStep.description}
          </p>

          <ul className="mt-3 space-y-1.5 rounded-xl border border-border bg-background/70 p-3 text-xs">
            {currentStep.checklist.map((item) => (
              <li key={item} className="flex items-start gap-2 text-foreground/90">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-radiant" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {currentStep.quickActionLabel && currentStep.onQuickAction && (
            <div className="mt-3">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="w-full border border-gold/30 text-gold hover:bg-gold/15"
                onClick={currentStep.onQuickAction}
              >
                <Sparkles className="size-3.5" />
                {currentStep.quickActionLabel}
              </Button>
            </div>
          )}

          {/* Progress Dots + Navigation Controls */}
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
            <div className="flex items-center gap-1.5">
              {steps.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Ir para passo ${idx + 1}`}
                  onClick={() => setStepIndex(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === stepIndex ? "w-6 bg-gold" : "w-2 bg-secondary hover:bg-muted-foreground"
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              {!isFirst && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setStepIndex((i) => i - 1)}
                >
                  <ArrowLeft className="size-3.5" /> Voltar
                </Button>
              )}
              {isLast ? (
                <Button type="button" size="sm" variant="radiant" onClick={onClose}>
                  Concluir Tour
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="default"
                  onClick={() => setStepIndex((i) => i + 1)}
                >
                  Próximo <ArrowRight className="size-3.5" />
                </Button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
