import { handle } from "@/lib/http";
import { signOut } from "@/lib/auth";

export async function POST() {
  return handle(() => signOut());
}
