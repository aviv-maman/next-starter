"use client";
import {
  type FC,
  type ReactNode,
  type SyntheticEvent,
  useActionState,
  useEffect,
  useRef,
} from "react";
import { useLocale } from "next-intl";
import type { ModerationOperation } from "@/lib/permissions";
import { moderate } from "./actions";

export type Control = Readonly<{
  operation: ModerationOperation;
  label: string;
  confirm: string;
  fields?: ReactNode;
  version?: string | number;
}>;

type ModerationFormsProps = Readonly<{
  userId: string;
  currentId: string;
  controls: readonly Control[];
  pendingLabel: string;
}>;

export const ModerationForms: FC<ModerationFormsProps> = ({
  userId,
  currentId,
  controls,
  pendingLabel,
}) => {
  const locale = useLocale();
  const [message, action, pending] = useActionState(moderate, "");
  const feedback = useRef<HTMLParagraphElement>(null);

  // Keep drafts on failure. A changed name or ban revision remounts the affected form.
  const handleEditReset = (event: SyntheticEvent<HTMLFormElement>): void => {
    const confirmation = event.currentTarget.elements.namedItem("confirmed");
    if (confirmation instanceof HTMLInputElement) {
      event.preventDefault();
      confirmation.checked = false;
    }
  };

  useEffect(() => {
    // A successful action may remove the form that contained keyboard focus.
    if (message && !pending) feedback.current?.focus();
  }, [message, pending]);

  return (
    <>
      <p ref={feedback} role="status" tabIndex={-1}>
        {pending ? pendingLabel : message}
      </p>
      {controls.map((control) => (
        <form
          key={`${control.operation}:${control.version ?? ""}`}
          action={action}
          onReset={
            control.operation === "ban" ||
            control.operation === "editBan" ||
            control.operation === "updateDisplayName"
              ? handleEditReset
              : undefined
          }
          onSubmit={pending ? (event) => event.preventDefault() : undefined}
        >
          <fieldset>
            <legend>{control.label}</legend>
            <input name="locale" type="hidden" value={locale} />
            <input name="expectedSessionId" type="hidden" value={currentId} />
            <input name="userId" type="hidden" value={userId} />
            <input name="operation" type="hidden" value={control.operation} />
            {control.fields}
            <label>
              <input name="confirmed" required type="checkbox" value="yes" /> {control.confirm}
            </label>{" "}
            <button aria-disabled={pending} type="submit">
              {control.label}
            </button>
          </fieldset>
        </form>
      ))}
    </>
  );
};
