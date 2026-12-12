import { z } from "zod";

export const loginSchema = z.object({ email: z.string().trim().email().toLowerCase() });

export type LoginState =
  | { status: "idle" }
  | { status: "invalid" | "sent"; email: string }
  | { status: "error"; problem: "unavailable" | "send"; email: string };
