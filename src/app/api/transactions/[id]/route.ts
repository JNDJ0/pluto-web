import { handle, idParam, readBody } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { deleteTxn, updateTxn } from "@/lib/repo";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const body = await readBody(req);
  return handle(async () => updateTxn(await requireUserId(), await idParam(params), body));
}

export async function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => deleteTxn(await requireUserId(), await idParam(params)));
}
