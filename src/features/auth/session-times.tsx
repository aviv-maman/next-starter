import type { FC, ReactElement } from "react";
import { useFormatter, useTranslations } from "next-intl";

type SessionTimesProps = Readonly<{ createdAt: Date; expiresAt: Date }>;

export const SessionTimes: FC<SessionTimesProps> = ({ createdAt, expiresAt }) => {
  const t = useTranslations("Account");
  const format = useFormatter();
  const time = (date: Date): ReactElement => (
    <time dateTime={date.toISOString()}>{format.dateTime(date, "utcTimestamp")}</time>
  );

  return t.rich("sessionTimes", {
    expires: () => time(expiresAt),
    signedIn: () => time(createdAt),
  });
};
