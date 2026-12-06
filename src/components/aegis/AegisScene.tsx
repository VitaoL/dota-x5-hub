import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { AegisFallback } from "./AegisFallback";
import type { AegisHandle } from "./aegis-three";

/** Caminhos do modelo (relativos ao `base` do Vite). Ficam aqui para não puxar o three.js. */
const MODEL_PATHS = { full: "models/aegis.glb", lite: "models/aegis-lite.glb" } as const;

/**
 * Aegis 3D com fallback. A única Aegis exibida é o modelo real (GLB); nunca há brasão
 * provisório. Ciclo de vida:
 *  1. Renderiza só a atmosfera (AegisFallback: brilho dourado + brasas CSS).
 *  2. Testa WebGL e, assim que o bloco está perto da tela (sem esperar idle: o hero fica no
 *     topo da Home), baixa o GLB (full ou lite) EM PARALELO com o `import("./aegis-three")`
 *     (three.js fica em chunk separado). O ArrayBuffer vai para createAegis: baixa uma vez só.
 *  3. O canvas só fica visível no primeiro frame, que já tem o modelo; ele se materializa
 *     (fade + escala + subida) sobre o brilho. Falha em qualquer etapa (sem WebGL, rede,
 *     decodificação, contexto perdido) -> permanece/volta só com a atmosfera.
 *
 * Props:
 *  - className: classes do contêiner (mescladas com `relative overflow-hidden`; posição/tamanho do chamador vencem).
 *  - intensity: "full" | "lite". Sem valor: automático (lite em ponteiro grosso ou <=4 núcleos).
 *  - align: "right" desloca a Aegis para a direita em telas largas (texto do hero à esquerda).
 *
 * Mais botões de ajuste (luz, brasas, paralaxe) em TUNING dentro de aegis-three.ts.
 */

type Status = "fallback" | "loading" | "webgl";

/**
 * Rede de segurança: esmaece as bordas do canvas (topo/base/lados) para que nunca apareça uma
 * borda dura, mesmo que algo desenhe com alpha > 0 até o limite. Os fades são curtos (6%) para
 * não cortar a Aegis, que fica bem dentro do enquadramento.
 */
const CANVAS_MASK = (() => {
  const m =
    "linear-gradient(to bottom, transparent, #000 6%, #000 94%, transparent), " +
    "linear-gradient(to right, transparent, #000 6%, #000 94%, transparent)";
  return { maskImage: m, WebkitMaskImage: m, maskComposite: "intersect", WebkitMaskComposite: "source-in" } as const;
})();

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
    // Sem IO considera perto; com IO, mede já no mount (o 1º callback do IO pode atrasar) para
    // começar o download imediatamente quando o hero está no topo da página.
    const rect0 = wrap.getBoundingClientRect();
    const measuredNear = rect0.bottom > -200 && rect0.top < window.innerHeight + 200;
    let near = typeof IntersectionObserver === "undefined" || measuredNear;
    let inView = near;
    let pageVisible = typeof document === "undefined" || document.visibilityState !== "hidden";
    let loadStarted = false;
    let errored = false; // onError pode chegar antes de createAegis retornar
    const abort = new AbortController();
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
      if (loadStarted || cancelled || !near) return;
      loadStarted = true;
      if (!probeWebGL()) return;
      setStatus("loading");
      try {
        // GLB e chunk do three.js em paralelo; o GLB é baixado só aqui.
        const url = `${import.meta.env.BASE_URL}${lite ? MODEL_PATHS.lite : MODEL_PATHS.full}`;
        const modelP = fetch(url, { signal: abort.signal }).then((r) => {
          if (!r.ok) throw new Error(`Aegis: GLB HTTP ${r.status}`);
          return r.arrayBuffer();
        });
        modelP.catch(() => {}); // evita rejeição sem tratamento se o import falhar antes
        const [mod, modelData] = await Promise.all([import("./aegis-three"), modelP]);
        if (cancelled) return;
        const rect = wrap.getBoundingClientRect();
        canvas.width = Math.max(1, Math.floor(rect.width));
        canvas.height = Math.max(1, Math.floor(rect.height));
        handle = mod.createAegis(canvas, {
          reducedMotion,
          lite,
          align,
          modelData,
          onFirstFrame: () => {
            if (cancelled) return;
            setReady(true);
            setStatus("webgl");
          },
          onError: (err) => {
            errored = true;
            if (!cancelled) console.warn("Aegis: modelo 3D indisponível, mantendo só o brilho.", err);
            fail();
          },
          onContextLost: fail,
        });
        if (cancelled || errored) {
          handle.dispose();
          handle = null;
          if (errored) fail(); // garante status "fallback" sem listeners/observers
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
      } catch (err) {
        if (!cancelled) console.warn("Aegis: modelo 3D indisponível, mantendo só o brilho.", err);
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

    void load(); // sem IntersectionObserver `near` já é true; com ele, o 1º callback dispara o load

    return () => {
      cancelled = true;
      abort.abort();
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
        className={`absolute inset-0 h-full w-full ${ready ? "opacity-100" : "opacity-0"}`}
        style={CANVAS_MASK}
      />
    </div>
  );
}

export default AegisScene;
