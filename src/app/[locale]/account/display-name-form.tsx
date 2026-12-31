"use client";
import { type FC, useActionState, useEffect, useId, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { updateDisplayName } from "./actions";

type DisplayNameFormProps = Readonly<{
  userId: string;
  name: string;
  label: string;
  save: string;
  saving: string;
}>;

export const DisplayNameForm: FC<DisplayNameFormProps> = ({
  userId,
  name,
  label,
  save,
  saving,
}) => {
  const locale = useLocale();
  const [result, action, pending] = useActionState(updateDisplayName, null);
  const [editing, setEditing] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const feedbackId = useId();
  const invalid = !pending && !editing && result?.invalid;

  useEffect(() => {
    if (invalid) input.current?.focus();
  }, [invalid]);

  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (pending) event.preventDefault();
        else setEditing(false);
      }}
    >
      <input name="locale" type="hidden" value={locale} />
      <input name="expectedUserId" type="hidden" value={userId} />
      <label>
        {label}{" "}
        <input
          ref={input}
          aria-describedby={feedbackId}
          aria-invalid={invalid || undefined}
          autoComplete="nickname"
          defaultValue={result?.draft ?? name}
          dir="auto"
          name="name"
          onChange={() => setEditing(true)}
          readOnly={pending}
          required
          type="text"
        />
      </label>{" "}
      <button aria-disabled={pending} type="submit">
        {save}
      </button>
      <p id={feedbackId} role="status">
        {pending ? saving : editing ? null : result?.message}
      </p>
    </form>
  );
};
