"use client";
import { type FC, useActionState, useEffect, useId, useRef, useState } from "react";
import { signIn, signOut } from "@/lib/auth-client";

type AuthFormProps = Readonly<{
  operation: "sign-in" | "sign-out";
  label: string;
  pendingLabel: string;
  failure: string;
  rateLimited: string;
  initialMessage?: string;
  invitation?: Readonly<{ hint: string; invalid: boolean; label: string }> | undefined;
}>;

export const AuthForm: FC<AuthFormProps> = ({
  operation,
  label,
  pendingLabel,
  failure,
  rateLimited,
  initialMessage = "",
  invitation,
}) => {
  const feedbackId = useId();
  const codeId = useId();
  const input = useRef<HTMLInputElement>(null);
  // A failed request must leave the pasted code available for a retry.
  const [code, setCode] = useState("");

  async function submitAuth(): Promise<string> {
    try {
      const { error } =
        operation === "sign-in"
          ? await signIn.social(
              { callbackURL: "/account", provider: "github" },
              { headers: code ? { "invitation-code": code } : {} },
            )
          : await signOut();
      if (error) return error.status === 429 ? rateLimited : failure;
      if (operation === "sign-out") window.location.replace("/");

      return "";
    } catch {
      return failure;
    }
  }

  const [message, action, pending] = useActionState(submitAuth, initialMessage);

  useEffect(() => {
    if (invitation?.invalid) input.current?.focus();
  }, [invitation?.invalid]);

  // Keep keyboard focus on the button. aria-disabled alone doesn't block submission.
  return (
    <form action={action} onSubmit={pending ? (event) => event.preventDefault() : undefined}>
      {invitation && (
        <div>
          <label htmlFor={codeId}>{invitation.label}</label>{" "}
          <input
            ref={input}
            aria-describedby={`${codeId}-hint ${feedbackId}`}
            aria-invalid={invitation.invalid && !code ? true : undefined}
            autoCapitalize="none"
            autoComplete="off"
            id={codeId}
            name="invitationCode"
            onChange={(event) => setCode(event.currentTarget.value.trim())}
            pattern="[A-Za-z0-9_\-]{43}"
            readOnly={pending}
            spellCheck={false}
            type="text"
            value={code}
          />
          <p id={`${codeId}-hint`}>{invitation.hint}</p>
        </div>
      )}
      <button aria-describedby={feedbackId} aria-disabled={pending} type="submit">
        {label}
      </button>
      <p id={feedbackId} role="status">
        {pending ? pendingLabel : message}
      </p>
    </form>
  );
};
