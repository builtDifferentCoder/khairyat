"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { feedPage, markRead } from "@/lib/checkin/feed";
import type { Cursor } from "@/lib/checkin/feed-model";

export async function olderNotifications(cursor: Cursor) {
  return feedPage(z.object({id: z.uuid(), created_at: z.iso.datetime({offset:true})}).parse(cursor));
}

export async function readNotifications(id: string | null) {
  if (!(await markRead(z.uuid().nullable().parse(id)))) return false;
  refresh();
  return true;
}
