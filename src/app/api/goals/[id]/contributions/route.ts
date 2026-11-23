import { handle, idParam, readBody } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { addContribution } from "@/lib/repo";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const body = await readBody(req);
  return handle(async () => addContribution(await requireUserId(), await idParam(params), body));
}
