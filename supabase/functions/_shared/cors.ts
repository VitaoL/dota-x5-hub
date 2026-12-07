export const DEFAULT_ALLOWED_ORIGINS = [
  "https://vitaol.github.io",
  "https://x5-galera-real.pages.dev",
  "https://x5-galera-teste.pages.dev",
  "http://localhost:5173",
  "http://localhost:5174",
];

/** Lista separada por vírgula (secret ALLOWED_ORIGINS); vazia usa o padrão. */
export function parseAllowedOrigins(raw: string | null | undefined): string[] {
  const list = (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length > 0 ? list : DEFAULT_ALLOWED_ORIGINS;
}

function matches(pattern: string, origin: string): boolean {
  if (pattern === origin) return true;
  const star = pattern.indexOf("*.");
  if (star === -1) return false;
  const prefix = pattern.slice(0, star); // ex.: "https://"
  const suffix = pattern.slice(star + 1); // ex.: ".pages.dev"
  if (!origin.startsWith(prefix) || !origin.endsWith(suffix)) return false;
  const label = origin.slice(prefix.length, origin.length - suffix.length);
  return label.length > 0 && !label.includes("/") && !label.includes(":");
}

export function isOriginAllowed(origin: string | null, allowed: string[]): boolean {
  return !!origin && allowed.some((p) => matches(p, origin));
}

export function corsHeaders(origin: string | null, allowed: string[]): Record<string, string> {
  const headers: Record<string, string> = {
    Vary: "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Max-Age": "86400",
  };
  if (origin && isOriginAllowed(origin, allowed)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

/** Resposta ao OPTIONS: 204 se a origem é permitida, 403 senão. */
export function preflight(req: Request, allowed: string[]): Response {
  const origin = req.headers.get("Origin");
  const ok = isOriginAllowed(origin, allowed);
  return new Response(null, { status: ok ? 204 : 403, headers: corsHeaders(origin, allowed) });
}
