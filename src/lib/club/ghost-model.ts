import { z } from "zod";
import { ghostCiphertext, ghostKey, ghostMessage } from "./ghost-message";

const instant = z.iso.datetime({ offset: true });
const avatar = z.object({ publicId: z.uuid(), letter: z.string().min(1).max(8) }).strict();
export const ghostPhase = z.enum(["ready", "live", "decide", "kept", "ghosted", "expired", "paused"]);
export const ghostRoomState = z.object({
  phase: ghostPhase,
  room: z.uuid().nullable(),
  opensUntil: instant.nullable(),
  endsAt: instant.nullable(),
  decideUntil: instant.nullable(),
  finishedAt: instant.nullable(),
  entered: z.boolean(),
  chosen: z.boolean(),
  self: avatar,
  peer: avatar.extend({ country: z.string().length(2).nullable() }),
  firstName: z.string().max(160).optional(),
}).strict().refine((state) => state.phase === "kept" ? Boolean(state.firstName) : state.firstName === undefined);
export type GhostRoomState = z.infer<typeof ghostRoomState>;

export const ghostChoice = z.enum(["keep", "ghost"]);
export const ghostOutcome = z.enum(["kept", "ghosted", "paused"]);
export const clubReportReason = z.enum(["harassment", "contact", "money", "other"]);
export const ghostTranscript = z.array(z.object({ own: z.boolean(), text: ghostMessage }).strict()).max(200);

export const buddyText = z.string().trim().min(1).max(1000);
export const buddyTranscript = z.array(z.object({ own: z.boolean(), text: buddyText }).strict()).max(100);
export const buddyMessages = z.array(z.object({ id: z.uuid(), body: buddyText, own: z.boolean(), sentAt: instant }).strict());
export type BuddyMessage = z.infer<typeof buddyMessages>[number];

export const ghostRelayInput = z.discriminatedUnion("event", [
  z.object({ event: z.literal("key"), room: z.uuid(), body: ghostKey }).strict(),
  z.object({ event: z.literal("message"), room: z.uuid(), body: ghostCiphertext }).strict(),
]);
export type GhostRelayInput = z.infer<typeof ghostRelayInput>;

export const ghostWireEvent = z.discriminatedUnion("event", [
  z.object({ event: z.literal("key"), sender: z.uuid(), body: ghostKey }).strict(),
  z.object({ event: z.literal("message"), sender: z.uuid(), body: ghostCiphertext }).strict(),
]);
export type GhostWireEvent = z.infer<typeof ghostWireEvent>;

export const ghostEntryTime = 10 * 60_000;
export const ghostChatTime = 5 * 60_000;
export const ghostDecideTime = 10_000;
export const ghostReportTime = 10 * 60_000;
