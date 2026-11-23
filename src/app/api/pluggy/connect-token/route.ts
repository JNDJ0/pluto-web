import { handle, readBody } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { createConnectToken } from "@/lib/pluggy";

export async function POST(req: Request) {
  const body = await readBody(req);
  const itemId = typeof body.itemId === "string" ? body.itemId : undefined;
  return handle(async () => ({ accessToken: await createConnectToken(await requireUserId(), itemId) }));
}
