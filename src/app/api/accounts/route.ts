import { handle, readBody } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { createAccount } from "@/lib/repo";

export async function POST(req: Request) {
  const body = await readBody(req);
  return handle(async () => createAccount(await requireUserId(), body));
}
