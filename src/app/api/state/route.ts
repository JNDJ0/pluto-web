import { connection, type NextRequest } from "next/server";
import { handle } from "@/lib/http";
import { getState } from "@/lib/repo";
import { pluggyConfig } from "@/lib/pluggy";
import { currentUser, AuthError } from "@/lib/auth";
import { monthOf, todayISO } from "@/lib/format";

export async function GET(req: NextRequest) {
  // Reads the database on every request; never prerender this at build time.
  await connection();
  return handle(async () => {
    const user = await currentUser();
    if (!user) throw new AuthError();
    const month = req.nextUrl.searchParams.get("month") || monthOf(todayISO());
    return { ...getState(user.id, month, pluggyConfig()), user };
  });
}
