import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { AegisFallback } from "./AegisFallback";
import type { AegisHandle } from "./aegis-three";

/**
 * Brasão "Aegis" 3D com fallback. Ciclo de vida:
 *  1. Renderiza o AegisFallback (SVG + brilho + brasas CSS).
 *  2. Só depois de idle (requestIdleCallback / setTimeout) E com o bloco perto da tela
 *     testa WebGL e faz `import("./aegis-three")` (three.js fica em chunk separado).
 *  3. Canvas faz fade-in depois do primeiro frame. Qualquer falha -> fica/volta no fallback.
 *
 * Props:
 *  - className: classes do contêiner (mescladas com `relative overflow-hidden`; posição/tamanho do chamador vencem).
 *  - intensity: "full" | "lite". Sem valor: automático (lite em ponteiro grosso ou <=4 núcleos).
 *  - align: "right" desloca o brasão para a direita em telas largas (texto do hero à esquerda).
 *
 * Mais botões de ajuste (luz, brasas, paralaxe) em TUNING dentro de aegis-three.ts.
 */

type Status = "fallback" | "loading" | "webgl";

const mq = (q: string) => typeof window.matchMedia === "function" && window.matchMedia(q).matches;

function probeWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function AegisScene({
  className = "",
  intensity,
  align = "center",
}: {
  className?: string;
  intensity?: "full" | "lite";
  align?: "center" | "right";
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<Status>("fallback");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    let cancelled = false;
    let handle: AegisHandle | null = null;
    let idleDone = false;
    let near = typeof IntersectionObserver === "undefined"; // sem IO: considera perto
    let inView = near;
    let pageVisible = typeof document === "undefined" || document.visibilityState !== "hidden";
    let loadStarted = false;
    let idleId: number | null = null;
    let timeoutId: number | null = null;
    let io: IntersectionObserver | null = null;
    let ro: ResizeObserver | null = null;
    let pointerBound = false;

    const reducedMotion = mq("(prefers-reduced-motion: reduce)");
    const finePointer = mq("(pointer: fine)") && !mq("(pointer: coarse)");
    const lite =
      intensity === "lite" ||
      (intensity === undefined &&
        (mq("(pointer: coarse)") ||
          (typeof navigator !== "undefined" &&
            typeof navigator.hardwareConcurrency === "number" &&
            navigator.hardwareConcurrency <= 4)));

    const sync = () => {
      if (!handle) return;
      if (inView && pageVisible) handle.start();
      else handle.stop();
    };

    const onPointer = (e: PointerEvent) => {
      handle?.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    const onVisibility = () => {
      pageVisible = document.visibilityState !== "hidden";
      sync();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const fail = () => {
      handle?.dispose();
      handle = null;
      if (pointerBound) window.removeEventListener("pointermove", onPointer);
      pointerBound = false;
      if (!cancelled) {
        setReady(false);
        setStatus("fallback");
      }
    };

    const load = async () => {
      if (loadStarted || cancelled || !idleDone || !near) return;
      loadStarted = true;
      if (!probeWebGL()) return;
      setStatus("loading");
      try {
        const mod = await import("./aegis-three");
        if (cancelled) return;
        const rect = wrap.getBoundingClientRect();
        canvas.width = Math.max(1, Math.floor(rect.width));
        canvas.height = Math.max(1, Math.floor(rect.height));
        handle = mod.createAegis(canvas, {
          reducedMotion,
          lite,
          align,
          onFirstFrame: () => {
            if (cancelled) return;
            setReady(true);
            setStatus("webgl");
          },
          onContextLost: fail,
        });
        if (cancelled) {
          handle.dispose();
          handle = null;
          return;
        }
        if (finePointer && !reducedMotion) {
          window.addEventListener("pointermove", onPointer, { passive: true });
          pointerBound = true;
        }
        if (typeof ResizeObserver !== "undefined") {
          ro = new ResizeObserver((entries) => {
            const r = entries[0]?.contentRect;
            if (r && handle) handle.resize(r.width, r.height);
          });
          ro.observe(wrap);
        }
        sync();
      } catch {
        fail();
      }
    };

    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          const e = entries[entries.length - 1];
          if (!e) return;
          inView = e.isIntersecting;
          if (inView) near = true;
          sync();
          void load();
        },
        { rootMargin: "200px" },
      );
      io.observe(wrap);
    }

    const onIdle = () => {
      idleDone = true;
      void load();
    };
    if (typeof requestIdleCallback === "function") {
      idleId = requestIdleCallback(onIdle, { timeout: 2500 });
    } else {
      timeoutId = window.setTimeout(onIdle, 200);
    }

    return () => {
      cancelled = true;
      if (idleId !== null && typeof cancelIdleCallback === "function") cancelIdleCallback(idleId);
      if (timeoutId !== null) clearTimeout(timeoutId);
      io?.disconnect();
      ro?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      if (pointerBound) window.removeEventListener("pointermove", onPointer);
      handle?.dispose();
      handle = null;
    };
  }, [intensity, align]);

  return (
    <div ref={wrapRef} aria-hidden="true" data-aegis={status} className={cn("relative overflow-hidden", className)}>
      <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}>
        <AegisFallback align={align} paused={ready} />
      </div>
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${
          ready ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

export default AegisScene;
