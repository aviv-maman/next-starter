import { type FC, useActionState, useEffect, useId, useRef } from "react";
import { useRouter } from "next/navigation";
import type { Messages } from "next-intl";
import { emailOtp, signIn } from "@/lib/auth-client";

type EmailOtpFormProps = Readonly<{
  address: string | undefined;
  banned: string | undefined;
  formId: string;
  invitationCode: string;
  labels: Messages["EmailOtp"];
  onInvalidInvitation: () => void;
  rateLimited: string;
  sessionId: string | undefined;
}>;

type State = Readonly<{ email: string; sent: boolean; message: string }>;

export const EmailOtpForm: FC<EmailOtpFormProps> = ({
  address,
  banned,
  formId,
  invitationCode,
  labels,
  onInvalidInvitation,
  rateLimited,
  sessionId,
}) => {
  const feedbackId = useId();
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const request = sessionId ? labels.connect : address ? labels.reauthenticate : labels.request;

  async function submit(previous: State, form: FormData): Promise<State> {
    const operation = form.get("operation");
    if (operation === "change") return { email: previous.email, message: "", sent: false };
    const email = address ?? (previous.sent ? previous.email : String(form.get("email")).trim());
    const options = {
      headers: sessionId
        ? { "expected-session-id": sessionId }
        : invitationCode
          ? { "invitation-code": invitationCode }
          : {},
    };
    const verifying = previous.sent && operation !== "resend";
    const failure = verifying ? labels.failed : labels.sendFailed;
    try {
      const otp = String(form.get("otp") ?? "");
      const { error } = !verifying
        ? await emailOtp.sendVerificationOtp(
            { email, type: sessionId ? "email-verification" : "sign-in" },
            options,
          )
        : sessionId
          ? await emailOtp.verifyEmail({ email, otp }, options)
          : await signIn.emailOtp({ email, otp }, options);
      if (error) {
        if (error.code === "INVITATION_REQUIRED") {
          // Better Auth consumed the code before the registration transaction started.
          onInvalidInvitation();

          return { email, message: labels.invitation, sent: false };
        }
        if (sessionId && (error.code === "SESSION_NOT_FRESH" || error.status === 401)) {
          router.refresh();

          return { email, message: labels.stale, sent: false };
        }
        if (error.code === "BANNED_USER" && banned) return { email, message: banned, sent: false };

        return { ...previous, email, message: error.status === 429 ? rateLimited : failure };
      }
      if (!verifying) return { email, message: labels.sent, sent: true };
      window.location.replace("/account");

      return previous;
    } catch {
      return { ...previous, email, message: failure };
    }
  }

  const [state, action, pending] = useActionState(submit, {
    email: address ?? "",
    message: "",
    sent: false,
  });

  useEffect(() => {
    if (state.sent) input.current?.focus();
  }, [state.sent]);

  return (
    <form
      action={action}
      id={formId}
      onSubmit={pending ? (event) => event.preventDefault() : undefined}
    >
      {address || state.sent ? (
        <p style={{ overflowWrap: "anywhere" }}>
          <bdi>{state.email}</bdi>
        </p>
      ) : (
        <label>
          {labels.email}{" "}
          <input
            aria-describedby={feedbackId}
            autoComplete="email"
            defaultValue={state.email}
            name="email"
            readOnly={pending}
            required
            type="email"
          />
        </label>
      )}{" "}
      {state.sent ? (
        <>
          <label>
            {labels.code}{" "}
            <input
              ref={input}
              aria-describedby={feedbackId}
              autoComplete="one-time-code"
              inputMode="numeric"
              name="otp"
              pattern="[0-9]{6}"
              readOnly={pending}
              required
              type="text"
            />
          </label>{" "}
          <button aria-disabled={pending} type="submit">
            {sessionId ? labels.verify : labels.confirm}
          </button>{" "}
          <button
            aria-disabled={pending}
            formNoValidate
            name="operation"
            type="submit"
            value="resend"
          >
            {labels.resend}
          </button>
          {!address && (
            <button
              aria-disabled={pending}
              formNoValidate
              name="operation"
              type="submit"
              value="change"
            >
              {labels.different}
            </button>
          )}
        </>
      ) : (
        <button aria-disabled={pending} type="submit">
          {request}
        </button>
      )}
      <p id={feedbackId} role="status">
        {pending ? labels.pending : state.message}
      </p>
    </form>
  );
};
