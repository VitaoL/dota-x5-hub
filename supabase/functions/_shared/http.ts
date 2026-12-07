export type Cors = Record<string, string>;

export function json(status: number, body: unknown, cors: Cors = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
  });
}

/** Corpo de erro padrão: `{error: code, message: <português>}`. */
export function error(status: number, code: string, message: string, cors: Cors = {}): Response {
  return json(status, { error: code, message }, cors);
}
