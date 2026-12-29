"use client";
import type { FC } from "react";
import { redirect } from "next/navigation";
import { useSessionStatus } from "@/lib/auth-client";

type SessionStatusProps = Readonly<{ userId: string; failure: string }>;

export const SessionStatus: FC<SessionStatusProps> = ({ userId, failure }) => {
  const status = useSessionStatus(userId);
  if (status === "changed") redirect("/");

  return <p role="status">{status === "error" ? failure : null}</p>;
};
