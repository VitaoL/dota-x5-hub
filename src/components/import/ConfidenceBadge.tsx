import { AlertTriangle } from "lucide-react";
import { Tag } from "@/components/broadcast";
import type { MatchLevel } from "@/lib/scoreboard/nickmatch";

/** Quão segura é a ligação entre o nome lido no print e o jogador do hub. */
export function ConfidenceBadge({ level, manual }: { level: MatchLevel; manual?: boolean }) {
  if (manual) return <Tag tone="neutral">Escolhido à mão</Tag>;
  switch (level) {
    case "exact":
      return <Tag tone="gold">Nome exato</Tag>;
    case "alias":
      return <Tag tone="neutral">Nome antigo</Tag>;
    case "fuzzy":
      return (
        <Tag tone="neutral" icon={AlertTriangle}>
          Parecido — confira
        </Tag>
      );
    default:
      return <Tag tone="neutral">Sem par</Tag>;
  }
}
