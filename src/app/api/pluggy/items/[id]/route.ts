import { handle } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { removeItem } from "@/lib/pluggy";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => removeItem(await requireUserId(), (await params).id));
}
