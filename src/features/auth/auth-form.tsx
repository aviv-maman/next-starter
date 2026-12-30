"use client";
import { type FC, useActionState, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import type { Messages } from "next-intl";
import { linkSocial, signIn, signOut } from "@/lib/auth-client";
import { EmailOtpForm } from "./email-otp-form";

type ProviderButton = Readonly<{ id: string; label: string }>;

type AuthFormProps = Readonly<
  {
    pendingLabel: string;
    failure: string;
    rateLimited: string;
    initialMessage?: string;
    email?:
      | Readonly<{ address?: string; banned?: string; labels: Messages["EmailOtp"] }>
      | undefined;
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
  email,
  invitation,
  ...props
}) => {
  const feedbackId = useId();
  const formId = useId();
  const codeId = useId();
  const input = useRef<HTMLInputElement>(null);
  // A failed request must leave the pasted code available for a retry.
  const [code, setCode] = useState("");
  const [invalidInvitation, setInvalidInvitation] = useState(invitation?.invalid ?? false);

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
    if (invalidInvitation) input.current?.focus();
  }, [invalidInvitation]);

  // Keep keyboard focus on the button. aria-disabled alone doesn't block submission.
  return (
    <>
      {invitation && (
        <div>
          <label htmlFor={codeId}>{invitation.label}</label>{" "}
          <input
            ref={input}
            aria-describedby={`${codeId}-hint ${feedbackId}`}
            aria-invalid={invalidInvitation || undefined}
            autoCapitalize="none"
            autoComplete="off"
            form={formId}
            id={codeId}
            name="invitationCode"
            onChange={(event) => {
              setInvalidInvitation(false);
              setCode(event.currentTarget.value.trim());
            }}
            pattern="[A-Za-z0-9_\-]{43}"
            readOnly={pending}
            spellCheck={false}
            type="text"
            value={code}
          />
          <p id={`${codeId}-hint`}>{invitation.hint}</p>
        </div>
      )}
      {(props.operation === "sign-out" || props.providers.length > 0) && (
        <form
          action={action}
          id={email ? undefined : formId}
          onSubmit={(event) => {
            // With both methods enabled the invitation field belongs to the email form.
            if (pending || input.current?.reportValidity() === false) event.preventDefault();
          }}
        >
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
        </form>
      )}
      <p id={feedbackId} role="status">
        {pending ? pendingLabel : message}
      </p>
      {email && (
        <EmailOtpForm
          address={email.address}
          banned={email.banned}
          formId={formId}
          invitationCode={code}
          labels={email.labels}
          onInvalidInvitation={() => setInvalidInvitation(true)}
          rateLimited={rateLimited}
          sessionId={props.operation === "link" ? props.sessionId : undefined}
        />
      )}
    </>
  );
};
