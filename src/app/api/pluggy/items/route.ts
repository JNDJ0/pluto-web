import { handle, readBody } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { syncItem } from "@/lib/pluggy";
import { UserError } from "@/lib/repo";

/** Called after the Pluggy Connect widget succeeds: stores the item and imports its data. */
export async function POST(req: Request) {
  const body = await readBody(req);
  return handle(async () => {
    const uid = await requireUserId();
    if (typeof body.itemId !== "string" || !body.itemId) throw new UserError("itemId ausente.", "Missing itemId.");
    return syncItem(uid, body.itemId);
  });
}
