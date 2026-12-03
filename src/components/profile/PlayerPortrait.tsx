import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useHeroes } from "@/lib/hooks";
import { useFinePointer, usePrefersReducedMotion } from "@/lib/fx";
import { cutoutUrl, heroBackgroundUrl, heroKey, imageUrl } from "@/lib/images";
import type { Player } from "@/lib/store";
import { cn } from "@/lib/utils";

/** Fundo do herói da zoeira do jogador (arquivo local ou arte oficial). Null sem herói ou sem imagem. */
export function useSignatureHeroBg(heroName: string | null | undefined): string | null {
  const { data: heroes } = useHeroes();
  return useMemo(() => {
    if (!heroName || !heroes) return null;
    const key = heroKey(heroName);
    const hero = Object.values(heroes).find((h) => heroKey(h.name) === key);
    if (!hero) return null;
    return heroBackgroundUrl(hero) ?? hero.img;
  }, [heroName, heroes]);
}

/**
 * Callback ref: escreve --px/--py (-1 a 1) no elemento enquanto o mouse passa por cima.
 * Só ponteiro fino e sem movimento reduzido; fora disso não faz nada (fica tudo parado).
 */
export function useParallax<T extends HTMLElement>(): (node: T | null) => void {
  const fine = useFinePointer();
  const reduced = usePrefersReducedMotion();
  const enabled = fine && !reduced;
  const cleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanup.current?.(), []);

  return useCallback(
    (node: T | null) => {
      cleanup.current?.();
      cleanup.current = null;
      if (!node || !enabled) return;
      let raf = 0;
      let x = 0;
      let y = 0;
      const flush = () => {
        raf = 0;
        node.style.setProperty("--px", x.toFixed(3));
        node.style.setProperty("--py", y.toFixed(3));
      };
      const move = (e: PointerEvent) => {
        const r = node.getBoundingClientRect();
        x = ((e.clientX - r.left) / r.width) * 2 - 1;
        y = ((e.clientY - r.top) / r.height) * 2 - 1;
        if (!raf) raf = requestAnimationFrame(flush);
      };
      const leave = () => {
        x = 0;
        y = 0;
        if (!raf) raf = requestAnimationFrame(flush);
      };
      node.addEventListener("pointermove", move);
      node.addEventListener("pointerleave", leave);
      cleanup.current = () => {
        if (raf) cancelAnimationFrame(raf);
        node.removeEventListener("pointermove", move);
        node.removeEventListener("pointerleave", leave);
      };
    },
    [enabled],
  );
}

const shift = (axis: "px" | "py", amount: number): string => `calc(var(--${axis}, 0) * ${amount}px)`;

/** Iniciais sobre um chanfro na cor do time (Radiant ou Dire, decidido pelo nome). */
function Initials({ player, className }: { player: Pick<Player, "nickname">; className?: string }) {
  const radiant = [...player.nickname].reduce((n, c) => n + c.charCodeAt(0), 0) % 2 === 0;
  return (
    <span
      className={cn(
        "chamfer grid place-items-center font-display font-extrabold uppercase",
        radiant ? "bg-radiant-deep text-radiant" : "bg-dire-deep text-dire",
        className,
      )}
    >
      {player.nickname.slice(0, 2)}
    </span>
  );
}

/**
 * Retrato que preenche o contêiner (que precisa ser relative): fundo do herói, recorte do jogador
 * (ou a foto num quadro chanfrado, ou as iniciais). Só o retrato principal da página carrega com prioridade.
 */
export function PlayerPortrait({
  player,
  heroBg,
  priority = false,
  parallax = false,
  className,
}: {
  player: Pick<Player, "nickname" | "photo">;
  heroBg: string | null;
  priority?: boolean;
  parallax?: boolean;
  className?: string;
}) {
  const [cutoutBroken, setCutoutBroken] = useState(false);
  const [photoBroken, setPhotoBroken] = useState(false);
  const cutout = cutoutBroken ? null : cutoutUrl(player.photo);
  const photo = photoBroken ? null : imageUrl(player.photo);
  const loading = priority ? "eager" : "lazy";
  const fetchPriority = priority ? "high" : "auto";
  const move = (amount: number): React.CSSProperties | undefined =>
    parallax ? { transform: `translate3d(${shift("px", amount)}, ${shift("py", amount / 2)}, 0)` } : undefined;

  return (
    <div className={cn("absolute inset-0 overflow-hidden", className)}>
      {heroBg ? (
        <img
          src={heroBg}
          alt=""
          aria-hidden
          loading={loading}
          decoding="async"
          className="absolute -inset-3 size-[calc(100%+1.5rem)] max-w-none object-cover object-top opacity-70 transition-transform duration-200 ease-out"
          style={move(10)}
        />
      ) : (
        <div aria-hidden className="bg-arena absolute inset-0" />
      )}
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-background via-background/20 to-transparent" />

      {cutout ? (
        <img
          src={cutout}
          alt={player.nickname}
          loading={loading}
          fetchPriority={fetchPriority}
          decoding="async"
          onError={() => setCutoutBroken(true)}
          className="absolute inset-x-0 bottom-0 h-[94%] w-full object-contain object-bottom drop-shadow-[0_0_18px_rgba(0,0,0,0.65)] transition-transform duration-200 ease-out"
          style={move(-14)}
        />
      ) : photo ? (
        <div className="chamfer absolute inset-x-[12%] bottom-4 top-6 overflow-hidden bg-secondary ring-1 ring-line-strong">
          <img
            src={photo}
            alt={player.nickname}
            loading={loading}
            fetchPriority={fetchPriority}
            decoding="async"
            onError={() => setPhotoBroken(true)}
            className="size-full object-cover"
          />
        </div>
      ) : (
        <div className="absolute inset-0 grid place-items-center">
          <Initials player={player} className="size-32 text-6xl" />
        </div>
      )}
    </div>
  );
}
