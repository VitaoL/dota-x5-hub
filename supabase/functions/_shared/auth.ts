import { error, type Cors } from "./http.ts";

/** Só o que o auth precisa do client admin do Supabase (injetado). */
export interface AdminLike {
  auth: {
    getUser(token: string): Promise<{
      data: { user: { id: string } | null };
      error: unknown;
    }>;
  };
  rpc(
    fn: string,
    args: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: unknown }>;
}

/** Devolve o id do organizador ou uma Response de erro (401/403). */
export async function requireOrganizer(
  req: Request,
  admin: AdminLike,
  cors: Cors = {},
): Promise<string | Response> {
  const header = req.headers.get("Authorization") ?? "";
  const token = /^Bearer\s+(.+)$/i.exec(header)?.[1]?.trim();
  if (!token) return error(401, "unauthorized", "Entre como organizador para usar isso.", cors);

  let userId: string | undefined;
  try {
    const { data, error: err } = await admin.auth.getUser(token);
    if (!err) userId = data.user?.id;
  } catch {
    userId = undefined;
  }
  if (!userId) return error(401, "unauthorized", "Sessão inválida. Entre de novo.", cors);

  const { data: isAdmin, error: roleErr } = await admin.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (roleErr || isAdmin !== true) {
    return error(403, "forbidden", "Só o organizador pode fazer isso.", cors);
  }
  return userId;
}
