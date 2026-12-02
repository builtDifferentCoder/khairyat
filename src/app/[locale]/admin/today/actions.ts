"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { manualAnswer } from "@/lib/admin/manual-reply-schema";
import { requireAdmin } from "@/lib/admin/session";
import { recordManualReply } from "@/lib/whatsapp/manual";

const idSchema = z.uuid();

export async function markManualSent(id: string) {
  const { engine, now } = await requireAdmin();
  if (!engine.manual || !idSchema.safeParse(id).success) return false;
  const changed = await engine.manual.markSent(id, now.toISOString());
  revalidatePath("/[locale]/admin/today", "page");
  return changed;
}

export async function saveManualReply(id: string, form: FormData) {
  const { engine, now } = await requireAdmin();
  const answer = manualAnswer.safeParse(form.get("answer"));
  if (!idSchema.safeParse(id).success || !answer.success) return false;
  const changed = await recordManualReply(engine, id, answer.data, now);
  revalidatePath("/[locale]/admin/today", "page");
  return changed;
}
