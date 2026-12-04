"use client";

import { ArrowDown, ArrowUp, Pencil, Trash2, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { moveContact, removeContact } from "@/app/actions/dashboard";
import type { Contact } from "@/lib/dashboard/types";
import { Plus } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { ContactForm } from "./ContactForm";

type ContactsEditorProps = {
  parentId: string;
  parentName: string;
  contacts: ReadonlyArray<Contact>;
  /** The plan's contacts-per-parent limit. */
  max: number;
  onboarding?: boolean;
  /** "Add contact" section heading id, for the add form's accessible name. */
  addHeading: string;
};

const iconButton =
  "inline-flex size-control items-center justify-center rule-grid border-border-strong text-text hover:bg-bg-subtle hover:text-text disabled:cursor-not-allowed disabled:opacity-60";

function IconAction({
  action,
  label,
  icon: Icon,
  contactId,
  direction,
  disabled,
}: {
  action: (formData: FormData) => Promise<void>;
  label: string;
  icon: LucideIcon;
  contactId: string;
  direction?: "up" | "down";
  disabled?: boolean;
}) {
  const router = useRouter();
  return (
    <form
      action={async (formData) => {
        await action(formData);
        router.refresh();
      }}
    >
      <input type="hidden" name="contactId" value={contactId} />
      {direction && <input type="hidden" name="direction" value={direction} />}
      <button type="submit" aria-label={label} title={label} disabled={disabled} className={iconButton}>
        <Icon aria-hidden="true" strokeWidth={1.5} className="size-5" />
      </button>
    </form>
  );
}

/** Hairline rows in alert order; the last one is the backup contact. Edit inline, no modals. */
export function ContactsEditor({ parentId, parentName, contacts, max, onboarding = false, addHeading }: ContactsEditorProps) {
  const t = useTranslations("contactForm");
  const s = useTranslations("settings");
  const [editing, setEditing] = useState<string | null>(null);
  const last = contacts.length - 1;

  return (
    <div className="flex flex-col gap-8">
      {contacts.length > 0 && (
        <ol aria-label={t("list", { name: parentName })} className="divide-y divide-border border-y-2 border-border-strong">
          {contacts.map((c, i) => (
            <li key={c.id} className="py-4">
              {editing === c.id ? (
                <ContactForm
                  parentId={parentId}
                  contact={c}
                  onDone={() => setEditing(null)}
                  onCancel={() => setEditing(null)}
                />
              ) : (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="w-6 font-mono text-sm text-text-muted tabular">{i + 1}</span>
                  <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-6">
                    <span className="font-bold text-text">
                      {c.name}
                      {i === last && contacts.length > 1 && (
                        <span className="ms-3 bg-indigo px-2 py-1 text-sm text-text-on-color">
                          {t("backup")}
                        </span>
                      )}
                    </span>
                    <span className="flex flex-wrap gap-x-4 text-sm text-text-muted">
                      <span className="font-mono" dir="ltr">
                        {c.whatsapp_number}
                      </span>
                      {c.email && <span dir="ltr">{c.email}</span>}
                    </span>
                  </div>
                  {!onboarding && (
                    <div className="flex flex-wrap items-center gap-2">
                      <IconAction
                        action={moveContact}
                        direction="up"
                        contactId={c.id}
                        icon={ArrowUp}
                        label={t("up", { name: c.name })}
                        disabled={i === 0}
                      />
                      <IconAction
                        action={moveContact}
                        direction="down"
                        contactId={c.id}
                        icon={ArrowDown}
                        label={t("down", { name: c.name })}
                        disabled={i === last}
                      />
                      <button
                        type="button"
                        aria-label={t("edit", { name: c.name })}
                        title={t("edit", { name: c.name })}
                        onClick={() => setEditing(c.id)}
                        className={iconButton}
                      >
                        <Pencil aria-hidden="true" strokeWidth={1.5} className="size-5" />
                      </button>
                      <IconAction action={removeContact} contactId={c.id} icon={Trash2} label={t("remove", { name: c.name })} />
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      <section aria-labelledby={addHeading} className="flex flex-col gap-4">
        <h3 id={addHeading} className={onboarding ? "text-lg" : "sr-only"}>
          {t("add")}
        </h3>
        {contacts.length < max ? (
          onboarding ? <ContactForm parentId={parentId} onboarding /> : (
            <details>
              <summary className={buttonClasses("secondary", "cursor-pointer")}>
                <Plus aria-hidden="true" className="size-5" />{t("add")}
              </summary>
              <div className="pt-4"><ContactForm parentId={parentId} /></div>
            </details>
          )
        ) : (
          <p className="text-text-muted">{s("contactsLimit", { max })}</p>
        )}
      </section>
    </div>
  );
}
