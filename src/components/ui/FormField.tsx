import { CircleAlert } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Label } from "./Label";

export type FieldControlProps = {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
};

type FormFieldProps = {
  label: string;
  hint?: string;
  error?: string;
  /** Render the control with the props that link it to the label, hint and error. */
  children: (control: FieldControlProps) => ReactNode;
};

export function FormField({ label, hint, error, children }: FormFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {hint && (
        <p id={hintId} className="text-sm text-text-muted">
          {hint}
        </p>
      )}
      {children({ id, "aria-describedby": describedBy, ...(error ? { "aria-invalid": true as const } : {}) })}
      {error && (
        <p id={errorId} className="flex items-center gap-2 text-sm font-medium text-alert-text">
          <CircleAlert aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
