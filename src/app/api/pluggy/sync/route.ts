import { handle } from "@/lib/http";
import { requireUserId } from "@/lib/auth";
import { syncAll } from "@/lib/pluggy";

export async function POST() {
  return handle(async () => syncAll(await requireUserId()));
}
