"use client";

import { useActionState, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";

export function ManualSendControls({ text, href, mark, labels }: {
  text: string; href: string; mark: () => Promise<boolean>;
  labels: { copy: string; copied: string; copyError: string; open: string; sent: string; stale: string };
}) {
  const [copyNotice, setCopyNotice] = useState("");
  const [result, submit, pending] = useActionState<boolean | null, FormData>(async () => mark(), null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopyNotice(labels.copied);
    } catch { setCopyNotice(labels.copyError); }
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={copy}>{labels.copy}</Button>
        <a className={buttonClasses("secondary")} href={href} target="_blank" rel="noreferrer">{labels.open}</a>
        <form action={submit}><Button type="submit" disabled={pending}>{labels.sent}</Button></form>
      </div>
      {(copyNotice || result === false) && <p role="status" className="text-sm text-text-muted">{result === false ? labels.stale : copyNotice}</p>}
    </div>
  );
}
