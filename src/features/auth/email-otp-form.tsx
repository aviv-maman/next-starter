import { type FC, useActionState, useEffect, useId, useRef } from "react";
import { useLocale } from "next-intl";
import { getPathname, useRouter } from "@/i18n/navigation";
import { emailOtp, signIn } from "@/lib/auth-client";
import type { EmailOtpLabels } from "./email-otp-labels";

export type SignInEmailOptions = Readonly<{
  address?: never;
  different: string;
  email: string;
  invitation: string;
  labels: EmailOtpLabels;
}>;

export type AccountEmailOptions = Readonly<{
  address: string;
  labels: EmailOtpLabels;
  stale: string;
}>;

type EmailOtpFormProps = Readonly<{
  formId: string;
  headers: Readonly<Record<string, string>>;
  onInvalidInvitation: (message: string) => void;
  operation: "sign-in" | "link" | "reauthenticate";
  options: SignInEmailOptions | AccountEmailOptions;
  rateLimited: string;
}>;

type State = Readonly<{ email: string; focusEmail?: boolean; message: string; sent: boolean }>;

export const EmailOtpForm: FC<EmailOtpFormProps> = ({
  formId,
  headers,
  onInvalidInvitation,
  operation,
  options,
  rateLimited,
}) => {
  const feedbackId = useId();
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const locale = useLocale();
  const { labels } = options;
  const connecting = operation === "link";

  async function submit(previous: State, form: FormData): Promise<State> {
    const intent = form.get("operation");
    if (intent === "change") {
      return { email: previous.email, focusEmail: true, message: "", sent: false };
    }
    const email =
      options.address ?? (previous.sent ? previous.email : String(form.get("email")).trim());
    const verifying = previous.sent && intent !== "resend";
    const failure = verifying ? labels.failed : labels.sendFailed;
    try {
      const otp = String(form.get("otp") ?? "");
      const { error } = !verifying
        ? await emailOtp.sendVerificationOtp(
            { email, type: connecting ? "email-verification" : "sign-in" },
            { headers },
          )
        : connecting
          ? await emailOtp.verifyEmail({ email, otp }, { headers })
          : await signIn.emailOtp({ email, otp }, { headers });
      if (error) {
        if (error.code === "INVITATION_REQUIRED" && options.address === undefined) {
          // Better Auth consumed the code before the registration transaction started.
          onInvalidInvitation(options.invitation);

          return { email, message: "", sent: false };
        }
        if (
          options.address !== undefined &&
          (error.code === "SESSION_NOT_FRESH" || error.status === 401)
        ) {
          router.refresh();

          return { email, message: options.stale, sent: false };
        }
        if (error.code === "BANNED_USER") return { email, message: labels.banned, sent: false };

        return { ...previous, email, message: error.status === 429 ? rateLimited : failure };
      }
      if (!verifying) return { email, message: labels.sent, sent: true };
      window.location.replace(getPathname({ href: "/account", locale }));

      return previous;
    } catch {
      return { ...previous, email, message: failure };
    }
  }

  const [state, action, pending] = useActionState(submit, {
    email: options.address ?? "",
    message: "",
    sent: false,
  });

  useEffect(() => {
    if (state.sent || state.focusEmail) input.current?.focus();
  }, [state.sent, state.focusEmail]);

  return (
    <form
      action={action}
      id={formId}
      onSubmit={pending ? (event) => event.preventDefault() : undefined}
    >
      {options.address !== undefined || state.sent ? (
        <p style={{ overflowWrap: "anywhere" }}>
          <bdi>{state.email}</bdi>
        </p>
      ) : (
        <label>
          {options.email}{" "}
          <input
            ref={input}
            aria-describedby={feedbackId}
            autoComplete="email"
            defaultValue={state.email}
            dir="ltr"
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
              dir="ltr"
              inputMode="numeric"
              name="otp"
              pattern="[0-9]{6}"
              readOnly={pending}
              required
              type="text"
            />
          </label>{" "}
          <button aria-disabled={pending} type="submit">
            {labels.confirm}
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
          {options.address === undefined && (
            <button
              aria-disabled={pending}
              formNoValidate
              name="operation"
              type="submit"
              value="change"
            >
              {options.different}
            </button>
          )}
        </>
      ) : (
        <button aria-disabled={pending} type="submit">
          {labels.request}
        </button>
      )}
      <p id={feedbackId} role="status">
        {pending ? labels.pending : state.message}
      </p>
    </form>
  );
};
