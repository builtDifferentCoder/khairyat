import { waitlistCsvHeader, waitlistCsvRow } from "@/lib/admin/csv";
import { getAdminContext } from "@/lib/admin/session";

export async function GET() {
  const context = await getAdminContext();
  const headers = { "Cache-Control": "private, no-store" };
  if (!context) return new Response(null, { status: 404, headers });
  const rows = context.admin.exportWaitlist()[Symbol.asyncIterator]();
  const encode = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) { controller.enqueue(encode.encode(waitlistCsvHeader)); },
    async pull(controller) {
      const row = await rows.next();
      if (row.done) controller.close();
      else controller.enqueue(encode.encode(waitlistCsvRow(row.value)));
    },
    async cancel() { await rows.return?.(); },
  });
  return new Response(stream, { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="khairyat-waitlist.csv"' } });
}
