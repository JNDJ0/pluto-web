import { handle } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { syncItem } from "@/lib/pluggy";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => syncItem(await requireUserId(), (await params).id));
}
