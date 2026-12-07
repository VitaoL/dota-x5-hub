import { ScoreboardSchema, type Scoreboard } from "../_shared/scoreboard-schema.ts";
import { requireOrganizer, type AdminLike } from "../_shared/auth.ts";
import { corsHeaders, parseAllowedOrigins, preflight } from "../_shared/cors.ts";
import { error, json } from "../_shared/http.ts";

type JsonSchema = Record<string, unknown>;

/**
 * JSON Schema do ScoreboardSchema para output_config.format. O zodOutputFormat do SDK
 * usa o zod v4 e não aceita este schema (zod v3), então convertemos aqui, só os tipos
 * que o schema usa. Sem min/max: os structured outputs não aceitam esses limites; quem
 * valida de verdade é o ScoreboardSchema.safeParse no handler.
 */
// deno-lint-ignore no-explicit-any
export function zodToJsonSchema(schema: any): JsonSchema {
  const def = schema._def;
  switch (def.typeName) {
    case "ZodObject": {
      const shape = def.shape();
      return {
        type: "object",
        properties: Object.fromEntries(
          Object.entries(shape).map(([k, v]) => [k, zodToJsonSchema(v)]),
        ),
        required: Object.keys(shape),
        additionalProperties: false,
      };
    }
    case "ZodArray":
      return { type: "array", items: zodToJsonSchema(def.type) };
    case "ZodNullable":
      return { anyOf: [zodToJsonSchema(def.innerType), { type: "null" }] };
    case "ZodString":
      return { type: "string" };
    case "ZodBoolean":
      return { type: "boolean" };
    case "ZodNumber":
      return { type: (def.checks ?? []).some((c: { kind: string }) => c.kind === "int") ? "integer" : "number" };
    case "ZodEnum":
      return { type: "string", enum: def.values };
    default:
      throw new Error(`zodToJsonSchema: tipo sem suporte ${def.typeName}`);
  }
}

export const DEFAULT_MODEL = "claude-opus-5-5";
export const MAX_IMAGES = 3;
export const MAX_IMAGE_BYTES = 3_500_000;
export const MAX_BODY_BYTES = 12_000_000;
export const MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type MediaType = (typeof MEDIA_TYPES)[number];
export interface ImageInput {
  mediaType: MediaType;
  data: string;
}
export interface Usage {
  inputTokens: number;
  outputTokens: number;
}

export type ExtractResult =
  | { kind: "ok"; scoreboard: unknown; usage: Usage; model?: string }
  | { kind: "refusal"; category: string | null }
  | { kind: "error"; error: unknown };

export interface Deps {
  env: (name: string) => string | undefined;
  admin: AdminLike;
  /** A chamada ao Claude, injetada (nos testes é um mock). */
  extract: (images: ImageInput[], model: string) => Promise<ExtractResult>;
}

/** Tamanho em bytes de um base64 sem decodificar. */
function decodedSize(b64: string): number {
  const len = b64.length;
  const pad = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return Math.floor((len * 3) / 4) - pad;
}

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function parseImages(body: unknown): ImageInput[] | "bad" | "too_large" {
  const raw = (body as { images?: unknown } | null)?.images;
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_IMAGES) return "bad";
  const out: ImageInput[] = [];
  for (const item of raw) {
    const mediaType = (item as { mediaType?: unknown } | null)?.mediaType;
    const data = (item as { data?: unknown } | null)?.data;
    if (!MEDIA_TYPES.includes(mediaType as MediaType)) return "bad";
    if (typeof data !== "string" || data.length === 0 || !BASE64.test(data)) return "bad";
    if (decodedSize(data) > MAX_IMAGE_BYTES) return "too_large";
    out.push({ mediaType: mediaType as MediaType, data });
  }
  return out;
}

export function createHandler(deps: Deps): (req: Request) => Promise<Response> {
  return async (req) => {
    const allowed = parseAllowedOrigins(deps.env("ALLOWED_ORIGINS"));
    if (req.method === "OPTIONS") return preflight(req, allowed);
    const cors = corsHeaders(req.headers.get("Origin"), allowed);

    if (req.method !== "POST") {
      return error(405, "method_not_allowed", "Use POST.", cors);
    }

    const who = await requireOrganizer(req, deps.admin, cors);
    if (who instanceof Response) return who;

    const declared = Number(req.headers.get("Content-Length") ?? 0);
    if (declared > MAX_BODY_BYTES) {
      return error(413, "too_large", "Os prints são grandes demais. Mande menos imagens ou reduza o tamanho.", cors);
    }
    let text: string;
    try {
      text = await req.text();
    } catch {
      return error(400, "bad_input", "Não consegui ler o pedido.", cors);
    }
    if (text.length > MAX_BODY_BYTES) {
      return error(413, "too_large", "Os prints são grandes demais. Mande menos imagens ou reduza o tamanho.", cors);
    }
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return error(400, "bad_input", "O pedido não é um JSON válido.", cors);
    }
    const images = parseImages(body);
    if (images === "bad") {
      return error(400, "bad_input", "Mande de 1 a 3 imagens (JPEG, PNG ou WebP) em base64.", cors);
    }
    if (images === "too_large") {
      return error(413, "too_large", "Uma das imagens passa de 3,5 MB. Reduza e tente de novo.", cors);
    }

    if (!deps.env("ANTHROPIC_API_KEY")) {
      return error(500, "missing_secret", "O servidor está sem a chave da IA (ANTHROPIC_API_KEY).", cors);
    }

    const model = deps.env("SCOREBOARD_MODEL")?.trim() || DEFAULT_MODEL;
    let result: ExtractResult;
    try {
      result = await deps.extract(images, model);
    } catch (e) {
      result = { kind: "error", error: e };
    }

    if (result.kind === "refusal") {
      return error(502, "refusal", "A IA se recusou a ler essa imagem. Tente outro print.", cors);
    }
    if (result.kind === "error") {
      // Só o nome do erro; nada do conteúdo da requisição vai para o log.
      console.error("scoreboard-extract upstream error:", (result.error as Error)?.name ?? "unknown");
      return error(502, "upstream", "Não consegui falar com a IA agora. Tente de novo em instantes.", cors);
    }

    const parsed = ScoreboardSchema.safeParse(result.scoreboard);
    if (!parsed.success) {
      return error(502, "bad_output", "A IA devolveu um formato inesperado. Tente de novo.", cors);
    }
    const extraction: Scoreboard = parsed.data;
    if (extraction.players.length === 0) {
      return error(422, "not_scoreboard", "Não achei um placar de Dota 2 nessas imagens.", cors);
    }

    return json(200, { extraction, model: result.model ?? model, usage: result.usage }, cors);
  };
}
