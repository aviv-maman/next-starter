"use client";
import { type FC, useActionState, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { useLocale } from "next-intl";
import { AUTH_LOCALE_HEADER } from "@/i18n/locales";
import { getPathname, useRouter } from "@/i18n/navigation";
import { linkSocial, signIn, signOut } from "@/lib/auth-client";
import { type AccountEmailOptions, EmailOtpForm, type SignInEmailOptions } from "./email-otp-form";

type ProviderButton = Readonly<{ id: string; label: string }>;

type AuthFormProps = Readonly<
  {
    pendingLabel: string;
    failure: string;
    rateLimited: string;
    initialMessage?: string;
    invitation?: Readonly<{ hint: string; invalid: boolean; label: string }> | undefined;
  } & (
    | { operation: "sign-out"; label: string; email?: never }
    | {
        operation: "sign-in";
        providers: readonly ProviderButton[];
        email?: SignInEmailOptions | undefined;
      }
    | {
        operation: "link" | "reauthenticate";
        providers: readonly ProviderButton[];
        sessionId: string;
        email?: AccountEmailOptions | undefined;
      }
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
  const hintId = useId();
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const locale = useLocale();
  // A failed request must leave the pasted code available for a retry.
  const [code, setCode] = useState("");
  // null shows provider feedback. An empty string keeps it cleared after an invitation error.
  const [invitationError, setInvitationError] = useState(
    invitation?.invalid ? initialMessage : null,
  );
  const headers: Record<string, string> = {};
  if ("sessionId" in props) headers["expected-session-id"] = props.sessionId;
  else if (code) headers["invitation-code"] = code;

  async function submitAuth(_previous: string, form: FormData): Promise<string> {
    try {
      if (props.operation === "sign-out") {
        const { error } = await signOut();
        if (error) return error.status === 429 ? rateLimited : failure;
        window.location.replace(getPathname({ href: "/", locale }));

        return "";
      }
      const provider = form.get("provider");
      if (typeof provider !== "string" || !props.providers.some(({ id }) => id === provider))
        return failure;
      setInvitationError(null);
      const authorize = props.operation === "link" ? linkSocial : signIn.social;
      const { error } = await authorize(
        {
          callbackURL: getPathname({ href: "/account", locale }),
          errorCallbackURL: getPathname({
            href: props.operation === "sign-in" ? "/" : "/account",
            locale,
          }),
          provider,
        },
        { headers },
      );
      if (
        props.operation !== "sign-in" &&
        (error?.code === "SESSION_NOT_FRESH" || error?.status === 401)
      ) {
        router.refresh();
      }
      if (error) return error.status === 429 ? rateLimited : failure;

      return "";
    } catch {
      return failure;
    }
  }

  const [message, action, pending] = useActionState(submitAuth, initialMessage);

  useEffect(() => {
    if (invitationError) input.current?.focus();
  }, [invitationError]);

  // Keep keyboard focus on the button. aria-disabled alone doesn't block submission.
  return (
    <>
      {invitation && (
        <div>
          <label htmlFor={codeId}>{invitation.label}</label>{" "}
          <input
            ref={input}
            aria-describedby={invitationError ? `${hintId} ${feedbackId}` : hintId}
            aria-invalid={invitationError ? true : undefined}
            autoCapitalize="none"
            autoComplete="off"
            dir="ltr"
            form={formId}
            id={codeId}
            name="invitationCode"
            onChange={(event) => {
              if (invitationError) setInvitationError("");
              setCode(event.currentTarget.value.trim());
            }}
            pattern="[A-Za-z0-9_\-]{43}"
            readOnly={pending}
            spellCheck={false}
            type="text"
            value={code}
          />
          <p id={hintId}>{invitation.hint}</p>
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
                aria-describedby={invitationError ? undefined : feedbackId}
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
        {pending ? pendingLabel : (invitationError ?? message)}
      </p>
      {email && props.operation !== "sign-out" && (
        <EmailOtpForm
          formId={formId}
          headers={{ ...headers, [AUTH_LOCALE_HEADER]: locale }}
          onInvalidInvitation={setInvitationError}
          operation={props.operation}
          options={email}
          rateLimited={rateLimited}
        />
      )}
    </>
  );
};
