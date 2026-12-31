"use client";
import { type FC, type ReactNode, useActionState, useEffect, useRef } from "react";
import { useLocale } from "next-intl";
import { signOutOtherSessions } from "./actions";

export type SessionControl = Readonly<
  {
    label: string;
    confirm: string;
    legend: ReactNode;
  } & ({ scope: "one"; sessionId: string } | { scope: "all" })
>;

type SessionFormsProps = Readonly<{
  currentId: string;
  controls: readonly SessionControl[];
  empty: string;
  initialMessage: string;
  pendingLabel: string;
}>;

export const SessionForms: FC<SessionFormsProps> = ({
  currentId,
  controls,
  empty,
  initialMessage,
  pendingLabel,
}) => {
  const locale = useLocale();
  const [message, action, pending] = useActionState(signOutOtherSessions, initialMessage);
  const feedback = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (message && !pending) feedback.current?.focus();
  }, [message, pending]);

  return (
    <>
      <p ref={feedback} role="status" tabIndex={-1}>
        {pending ? pendingLabel : message}
      </p>
      {controls.length === 0 && <p>{empty}</p>}
      {controls.map((control) => (
        <form
          key={control.scope === "one" ? control.sessionId : "all"}
          action={action}
          onSubmit={pending ? (event) => event.preventDefault() : undefined}
        >
          <fieldset>
            <legend>{control.legend}</legend>
            <input name="locale" type="hidden" value={locale} />
            <input name="expectedSessionId" type="hidden" value={currentId} />
            <input name="scope" type="hidden" value={control.scope} />
            {control.scope === "one" && (
              <input name="sessionId" type="hidden" value={control.sessionId} />
            )}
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
