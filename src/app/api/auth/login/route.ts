import { handle, readBody } from "@/lib/http";
import { signIn } from "@/lib/auth";

export async function POST(req: Request) {
  const body = await readBody(req);
  return handle(() => signIn(body));
}
