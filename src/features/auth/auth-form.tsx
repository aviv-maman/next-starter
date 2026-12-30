"use client";
import { type FC, useActionState, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { linkSocial, signIn, signOut } from "@/lib/auth-client";

type ProviderButton = Readonly<{ id: string; label: string }>;

type AuthFormProps = Readonly<
  {
    pendingLabel: string;
    failure: string;
    rateLimited: string;
    initialMessage?: string;
    invitation?: Readonly<{ hint: string; invalid: boolean; label: string }> | undefined;
  } & (
    | { operation: "sign-out"; label: string }
    | { operation: "sign-in"; providers: readonly ProviderButton[] }
    | { operation: "link"; providers: readonly ProviderButton[]; sessionId: string }
  )
>;

export const AuthForm: FC<AuthFormProps> = ({
  pendingLabel,
  failure,
  rateLimited,
  initialMessage = "",
  invitation,
  ...props
}) => {
  const feedbackId = useId();
  const codeId = useId();
  const input = useRef<HTMLInputElement>(null);
  // A failed request must leave the pasted code available for a retry.
  const [code, setCode] = useState("");

  async function submitAuth(_previous: string, form: FormData): Promise<string> {
    try {
      if (props.operation === "sign-out") {
        const { error } = await signOut();
        if (error) return error.status === 429 ? rateLimited : failure;
        window.location.replace("/");

        return "";
      }
      const provider = form.get("provider");
      if (typeof provider !== "string" || !props.providers.some(({ id }) => id === provider))
        return failure;
      const { error } =
        props.operation === "link"
          ? await linkSocial(
              { callbackURL: "/account", errorCallbackURL: "/account", provider },
              { headers: { "expected-session-id": props.sessionId } },
            )
          : await signIn.social(
              { callbackURL: "/account", provider },
              { headers: code ? { "invitation-code": code } : {} },
            );
      if (error) return error.status === 429 ? rateLimited : failure;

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
      {props.operation === "sign-out" ? (
        <button aria-describedby={feedbackId} aria-disabled={pending} type="submit">
          {props.label}
        </button>
      ) : (
        props.providers.map(({ id, label }) => (
          <button
            key={id}
            aria-describedby={feedbackId}
            aria-disabled={pending}
            name="provider"
            type="submit"
            value={id}
          >
            {id === "google" && (
              <Image
                alt=""
                height={40}
                src="/google.svg"
                style={{ verticalAlign: "middle" }}
                unoptimized
                width={40}
              />
            )}{" "}
            {label}
          </button>
        ))
      )}
      <p id={feedbackId} role="status">
        {pending ? pendingLabel : message}
      </p>
    </form>
  );
};
