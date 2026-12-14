import { headers } from "next/headers";
import { testAuthEnabled } from "@/lib/auth/test-mode";
import { getClubContext } from "@/lib/club/data";
import { ghostNow } from "@/lib/club/ghost-data";

export async function GET() {
  const request = await headers();
  const context = testAuthEnabled(process.env, request.get("host")) ? await getClubContext() : null;
  return Response.json({ now: +(await ghostNow(context)) }, { headers: { "Cache-Control": "no-store" } });
}
