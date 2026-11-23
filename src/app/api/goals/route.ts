import { handle, readBody } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { createGoal } from "@/lib/repo";

export async function POST(req: Request) {
  const body = await readBody(req);
  return handle(async () => createGoal(await requireUserId(), body));
}
