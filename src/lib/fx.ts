import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

/** Assina uma media query; sem matchMedia (SSR/testes antigos) usa `fallback`. */
function useMediaQuery(query: string, fallback: boolean): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
      const mq = window.matchMedia(query);
      mq.addEventListener?.("change", cb);
      return () => mq.removeEventListener?.("change", cb);
    },
    [query],
  );
  const get = () =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia(query).matches
      : fallback;
  return useSyncExternalStore(subscribe, get, () => fallback);
}

export function usePrefersReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)", false);
}

/** Mouse de verdade (não toque): liga luz que segue o ponteiro e parallax. */
export function useFinePointer(): boolean {
  return useMediaQuery("(hover: hover) and (pointer: fine)", false);
}

export function usePageVisible(): boolean {
  const subscribe = useCallback((cb: () => void) => {
    document.addEventListener("visibilitychange", cb);
    return () => document.removeEventListener("visibilitychange", cb);
  }, []);
  return useSyncExternalStore(
    subscribe,
    () => document.visibilityState !== "hidden",
    () => true,
  );
}

// --- useInView: um IntersectionObserver compartilhado (por rootMargin) ---------------

type Listener = (inView: boolean) => void;
interface Shared {
  io: IntersectionObserver;
  listeners: Map<Element, Set<Listener>>;
}
const shared = new Map<string, Shared>();

const hasIO = () => typeof IntersectionObserver !== "undefined";

function getShared(rootMargin: string): Shared {
  let s = shared.get(rootMargin);
  if (!s) {
    const listeners = new Map<Element, Set<Listener>>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) listeners.get(e.target)?.forEach((fn) => fn(e.isIntersecting));
      },
      { rootMargin },
    );
    s = { io, listeners };
    shared.set(rootMargin, s);
  }
  return s;
}

function observe(el: Element, rootMargin: string, fn: Listener): () => void {
  const s = getShared(rootMargin);
  let set = s.listeners.get(el);
  if (!set) {
    set = new Set();
    s.listeners.set(el, set);
    s.io.observe(el);
  }
  set.add(fn);
  return () => {
    const cur = s.listeners.get(el);
    if (!cur) return;
    cur.delete(fn);
    if (cur.size === 0) {
      s.listeners.delete(el);
      s.io.unobserve(el);
    }
  };
}

/**
 * true quando o elemento entra na tela. Sem IntersectionObserver já começa em true
 * (o conteúdo nunca fica escondido). `once` (padrão) trava em true depois da primeira vez.
 */
export function useInView(
  ref: RefObject<Element | null>,
  { once = true, rootMargin = "0px 0px -10% 0px" }: { once?: boolean; rootMargin?: string } = {},
): boolean {
  const [inView, setInView] = useState(() => !hasIO());
  useEffect(() => {
    const el = ref.current;
    if (!el || !hasIO()) {
      setInView(true);
      return;
    }
    let off: () => void = () => {};
    off = observe(el, rootMargin, (v) => {
      if (v) {
        setInView(true);
        if (once) off();
      } else if (!once) {
        setInView(false);
      }
    });
    return () => off();
  }, [ref, once, rootMargin]);
  return inView;
}

/**
 * Callback ref que escreve --mx/--my (px dentro do elemento) e data-light="on" enquanto o
 * mouse está em cima. No-op em toque e com movimento reduzido.
 */
export function usePointerLight<T extends HTMLElement>(): (node: T | null) => void {
  const reduced = usePrefersReducedMotion();
  const fine = useFinePointer();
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
        node.style.setProperty("--mx", `${x}px`);
        node.style.setProperty("--my", `${y}px`);
      };
      const move = (e: PointerEvent) => {
        const r = node.getBoundingClientRect();
        x = e.clientX - r.left;
        y = e.clientY - r.top;
        node.dataset.light = "on";
        if (!raf) raf = requestAnimationFrame(flush);
      };
      const leave = () => {
        delete node.dataset.light;
      };
      node.addEventListener("pointermove", move);
      node.addEventListener("pointerleave", leave);
      cleanup.current = () => {
        if (raf) cancelAnimationFrame(raf);
        node.removeEventListener("pointermove", move);
        node.removeEventListener("pointerleave", leave);
        delete node.dataset.light;
      };
    },
    [enabled],
  );
}
