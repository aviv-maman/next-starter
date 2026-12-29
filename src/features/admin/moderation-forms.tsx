"use client";
import {
  type FC,
  type ReactNode,
  type SyntheticEvent,
  useActionState,
  useEffect,
  useRef,
} from "react";
import { moderate } from "./actions";
import { BanFields } from "./ban-fields";

export type Control = Readonly<
  { label: string; confirm: string } & (
    | { operation: "ban"; reasonLabel: string; durationLabel: string; options: ReactNode }
    | { operation: "unban"; banRevision: number }
    | { operation: "revokeSession"; fields: ReactNode }
    | { operation: "revokeAll" }
  )
>;

type ModerationFormsProps = Readonly<{
  userId: string;
  controls: readonly Control[];
  pendingLabel: string;
}>;

export const ModerationForms: FC<ModerationFormsProps> = ({ userId, controls, pendingLabel }) => {
  const [message, action, pending] = useActionState(moderate, "");
  const feedback = useRef<HTMLParagraphElement>(null);

  // React's native form reset also resets the selected option. Only clear confirmation
  // when the ban form remains mounted after a failed attempt.
  const handleBanReset = (event: SyntheticEvent<HTMLFormElement>): void => {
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
          key={control.operation === "unban" ? control.banRevision : control.operation}
          action={action}
          onReset={control.operation === "ban" ? handleBanReset : undefined}
          onSubmit={pending ? (event) => event.preventDefault() : undefined}
        >
          <fieldset>
            <legend>{control.label}</legend>
            <input name="userId" type="hidden" value={userId} />
            <input name="operation" type="hidden" value={control.operation} />
            {control.operation === "ban" && (
              <BanFields durationLabel={control.durationLabel} reasonLabel={control.reasonLabel}>
                {control.options}
              </BanFields>
            )}
            {control.operation === "unban" && (
              <input name="banRevision" type="hidden" value={control.banRevision} />
            )}
            {control.operation === "revokeSession" && control.fields}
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
