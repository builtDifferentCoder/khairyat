import type { ErrorEvent } from "@sentry/nextjs";

const types = new Set(["Error", "TypeError", "ReferenceError", "RangeError", "SyntaxError", "URIError", "AggregateError"]);
const pushSteps = new Set(["permission", "worker", "subscribe", "save", "test"]);
const pushProblems = new Set(["denied", "unsupported", "configuration", "worker", "network", "subscription", "session", "origin", "device", "linked"]);
const coordinate = (value: number | undefined) => typeof value === "number" && Number.isSafeInteger(value) && value > 0 && value <= 1_000_000 ? value : undefined;

export const privateData = {
  userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false,
  databaseQueryData: false, queues: false, stackFrameVariables: false, frameContextLines: 0,
};

/** Rebuild events from a small allowlist. Free text, request data, breadcrumbs,
 * DOM labels and local variables can all contain family information. */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  const pushStep = event.tags?.push_step;
  const pushProblem = event.tags?.push_problem;
  const values = event.exception?.values?.map((item) => ({
    type: item.type && types.has(item.type) ? item.type : "Error",
    value: "Application error",
    stacktrace: { frames: item.stacktrace?.frames?.map((frame) => ({
      filename: "application.js", lineno: coordinate(frame.lineno), colno: coordinate(frame.colno),
    })) ?? [] },
  }));
  return {
    type: undefined,
    level: "error",
    event_id: event.event_id && /^[0-9a-f]{32}$/i.test(event.event_id) ? event.event_id : undefined,
    timestamp: typeof event.timestamp === "number" ? event.timestamp : undefined,
    platform: "javascript",
    ...(typeof pushStep === "string" && pushSteps.has(pushStep) && {
      tags: {
        push_step: pushStep,
        ...(typeof pushProblem === "string" && pushProblems.has(pushProblem) && { push_problem: pushProblem }),
      },
    }),
    exception: { values: values?.length ? values : [{ type: "Error", value: "Application error" }] },
  };
}
