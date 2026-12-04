"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { manualAnswer } from "@/lib/admin/manual-reply-schema";

export function ManualReplyForm({ save, status, labels }: {
  save: (form: FormData) => Promise<boolean>; status: string;
  labels: { group: string; fine: string; help: string; none: string; failed: string };
}) {
  const [result, submit, pending] = useActionState<boolean | null, FormData>(async (_, form) => {
    return manualAnswer.safeParse(form.get("answer")).success ? save(form) : false;
  }, null);
  const replied = status === "replied_ok" || status === "needs_help";
  return (
    <form action={submit} className="flex flex-col gap-2" aria-label={labels.group}>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="answer" value="fine" variant="secondary" className="border-ok text-ok-text" disabled={pending || status === "replied_ok"}>{labels.fine}</Button>
        <Button type="submit" name="answer" value="help" variant="danger" disabled={pending || status === "needs_help"}>{labels.help}</Button>
        <Button type="submit" name="answer" value="none" variant="secondary" disabled={pending || replied}>{labels.none}</Button>
      </div>
      {result === false && <p className="text-sm text-text-muted" role="status">{labels.failed}</p>}
    </form>
  );
}
