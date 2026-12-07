// Entrada Deno: único arquivo daqui que usa Deno, o SDK da Anthropic e o supabase-js.
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { ScoreboardSchema } from "../_shared/scoreboard-schema.ts";
import { createHandler, zodToJsonSchema, type ExtractResult, type ImageInput } from "./handler.ts";
import { SYSTEM_PROMPT, USER_INSTRUCTION } from "./prompt.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  { auth: { persistSession: false, autoRefreshToken: false } },
);

async function extract(images: ImageInput[], model: string): Promise<ExtractResult> {
  const client = new Anthropic({
    apiKey: Deno.env.get("ANTHROPIC_API_KEY"),
    timeout: 120_000,
    maxRetries: 1,
  });
  try {
    // Structured outputs via output_config.format (json_schema). O helper zodOutputFormat do
    // SDK exige zod v4 e o schema compartilhado é zod v3, então o JSON Schema vem de
    // zodToJsonSchema e a validação fica com o ScoreboardSchema (no handler). Sem `thinking`
    // (sempre ligado no Opus 5.5) e sem `tool_choice` (forçado dá 400).
    // `fallbacks: "default"` (beta server-side-fallback-2026-07-01): se o classificador
    // recusar, a API refaz o pedido no modelo de fallback; por isso vem de client.beta.
    const response = await client.beta.messages.create({
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      model,
      max_tokens: 16000,
      system: SYSTEM_PROMPT,
      output_config: { effort: "medium", format: { type: "json_schema", schema: zodToJsonSchema(ScoreboardSchema) } },
      messages: [{
        role: "user",
        content: [
          ...images.map((img) => ({
            type: "image" as const,
            source: { type: "base64" as const, media_type: img.mediaType, data: img.data },
          })),
          { type: "text" as const, text: USER_INSTRUCTION },
        ],
      }],
    });
    if (response.stop_reason === "refusal") {
      return { kind: "refusal", category: response.stop_details?.category ?? null };
    }
    const block = response.content.find((b) => b.type === "text");
    let scoreboard: unknown = null;
    try {
      scoreboard = block && block.type === "text" ? JSON.parse(block.text) : null;
    } catch {
      scoreboard = null; // o handler responde 502 bad_output
    }
    return {
      kind: "ok",
      model: response.model, // modelo que de fato respondeu (pode ser o de fallback)
      scoreboard,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
    };
  } catch (e) {
    return { kind: "error", error: e };
  }
}

Deno.serve(createHandler({ env: (name) => Deno.env.get(name), admin, extract }));
