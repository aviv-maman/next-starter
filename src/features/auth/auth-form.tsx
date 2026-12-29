"use client";
import { type FC, useActionState, useId } from "react";
import { signIn, signOut } from "@/lib/auth-client";

type AuthFormProps = Readonly<{
  operation: "sign-in" | "sign-out";
  label: string;
  pendingLabel: string;
  failure: string;
  rateLimited: string;
  initialMessage?: string;
}>;

export const AuthForm: FC<AuthFormProps> = ({
  operation,
  label,
  pendingLabel,
  failure,
  rateLimited,
  initialMessage = "",
}) => {
  const feedbackId = useId();
  const [message, action, pending] = useActionState(async (): Promise<string> => {
    try {
      const { error } =
        operation === "sign-in"
          ? await signIn.social({ callbackURL: "/account", provider: "github" })
          : await signOut();
      if (error) return error.status === 429 ? rateLimited : failure;
      if (operation === "sign-out") window.location.replace("/");

      return "";
    } catch {
      return failure;
    }
  }, initialMessage);

  // Keep keyboard focus on the button. aria-disabled alone doesn't block submission.
  return (
    <form action={action} onSubmit={pending ? (event) => event.preventDefault() : undefined}>
      <button aria-describedby={feedbackId} aria-disabled={pending} type="submit">
        {label}
      </button>
      <p id={feedbackId} role="status">
        {pending ? pendingLabel : message}
      </p>
    </form>
  );
};
