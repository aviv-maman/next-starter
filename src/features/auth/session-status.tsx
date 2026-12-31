"use client";
import { type FC, useEffect } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useSessionStatus } from "@/lib/auth-client";

type SessionStatusProps = Readonly<{
  userId: string | undefined;
  signedInAt: number | undefined;
  failure: string;
}>;

export const SessionStatus: FC<SessionStatusProps> = ({ userId, signedInAt, failure }) => {
  const pathname = usePathname();
  const router = useRouter();
  const { state, signedInAt: observedSignedInAt } = useSessionStatus(userId);

  useEffect(() => {
    // Either the server render or the browser check can finish first.
    const replaced =
      signedInAt !== undefined &&
      observedSignedInAt !== undefined &&
      signedInAt !== observedSignedInAt;
    if (state === "changed" || (replaced && pathname === "/")) router.replace("/");
    else if (replaced) router.refresh();
  }, [observedSignedInAt, pathname, router, signedInAt, state]);

  if (!userId) return null;

  return <p role="status">{state === "error" ? failure : null}</p>;
};
