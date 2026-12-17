import { z } from "zod";
import type { getClubContext } from "./data";
import { clubFixture } from "./fixture";

const boardMember = z.object({
  public_id: z.uuid(), rank: z.number().int().positive(), kept_count: z.number().int().positive(),
  letter: z.string().min(1), country_code: z.string().nullable(), self: z.boolean(), glowing: z.boolean(),
}).strict();

const boardData = z.object({ week: z.iso.date(), badges: z.number().int().min(0).max(20), members: boardMember.array() }).strict();
export type Leaderboard = z.infer<typeof boardData>;

export async function getLeaderboard(context: NonNullable<Awaited<ReturnType<typeof getClubContext>>>): Promise<Leaderboard | null> {
  if (!context.settings.club_enabled) return null;
  if (context.test) {
    const fixture = clubFixture(context.user.id);
    if (!fixture.joined || fixture.accepted < 1) return null;
    const samples = [["A", "AE", 14], ["J", "BR", 11], ["H", "PK", 9], ["N", "IN", 8], ["S", "ES", 7], ["T", "US", 6]] as const;
    return { week: "2026-12-07", badges: context.settings.leaderboard_top_n_badge,
      members: context.user.id.includes("board-empty") ? [] : samples.map(([letter, country_code, kept_count], i) => ({
        public_id: `33000000-2324-4000-a000-${String(i + 1).padStart(12, "0")}`, rank: i + 1,
        letter, country_code, kept_count, self: i === 2, glowing: i === 0,
      })) };
  }
  const { data, error } = await context.db.rpc("khairyat_board_live", { p_user: context.user.id, p_now: context.now.toISOString() });
  const parsed = boardData.safeParse(data);
  return !error && parsed.success ? parsed.data : null;
}
