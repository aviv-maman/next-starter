"use client";
import { type FC, useActionState, useId, useState } from "react";
import { type Locale, useLocale } from "next-intl";
import { LANGUAGE_NAMES, LOCALE_DIRECTIONS, LOCALES } from "@/i18n/locales";
import { updateEmailLanguage } from "./actions";

type EmailLanguageFormProps = Readonly<{
  userId: string;
  initialLocale: Locale | null;
  label: string;
  defaultLabel: string;
  save: string;
  saving: string;
}>;

export const EmailLanguageForm: FC<EmailLanguageFormProps> = ({
  userId,
  initialLocale,
  label,
  defaultLabel,
  save,
  saving,
}) => {
  const locale = useLocale();
  const [result, action, pending] = useActionState(updateEmailLanguage, null);
  const [editing, setEditing] = useState(false);
  const feedbackId = useId();
  const selection = result?.draft ?? initialLocale ?? "";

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
        <select
          key={selection}
          aria-describedby={feedbackId}
          defaultValue={selection}
          disabled={pending}
          name="communicationLocale"
          onChange={() => setEditing(true)}
        >
          <option value="">{defaultLabel}</option>
          {LOCALES.map((language) => (
            <option
              key={language}
              dir={LOCALE_DIRECTIONS[language]}
              lang={language}
              value={language}
            >
              {LANGUAGE_NAMES[language]}
            </option>
          ))}
        </select>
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
