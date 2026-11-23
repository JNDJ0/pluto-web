import { UserError } from "./repo";
import { AuthError } from "./auth";

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const v = await req.json();
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

/** Wraps a route handler so thrown errors become JSON responses. */
export async function handle(fn: () => unknown | Promise<unknown>) {
  try {
    const data = await fn();
    return Response.json(data ?? { ok: true });
  } catch (e) {
    // The client shows `error` or `errorEn` depending on the chosen language.
    if (e instanceof AuthError)
      return Response.json({ error: "Entre na sua conta para continuar.", errorEn: "Please sign in to continue.", code: "auth" }, { status: 401 });
    if (e instanceof UserError) return Response.json({ error: e.message, errorEn: e.en }, { status: 400 });
    console.error(e);
    const message = e instanceof Error ? e.message : "Erro inesperado.";
    return Response.json({ error: message, errorEn: e instanceof Error ? e.message : "Unexpected error." }, { status: 500 });
  }
}

export const idParam = async (params: Promise<{ id: string }>) => {
  const { id } = await params;
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) throw new UserError("Identificador inválido.", "Invalid identifier.");
  return n;
};
