import type { FieldErrors } from "./schemas";

/** Form-level problems, shown in the role="alert" line (messages: formErrors.<code>). */
export type FormProblem = "save" | "limitParents" | "limitContacts" | "notFound" | "confirm" | "noContacts";

/** What a dashboard form's Server Action returns to useActionState. */
export type FormState<K extends string = string> =
  | { status: "idle" }
  | { status: "saved"; at: number }
  | { status: "invalid"; errors: FieldErrors<K>; values: Partial<Record<K, string>> }
  | { status: "error"; problem: FormProblem; max?: number; values: Partial<Record<K, string>> };

export const IDLE: FormState = { status: "idle" };

export type LoginState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "invalid"; email: string }
  | { status: "error"; problem: "send" | "unavailable"; email: string };
