"use client";
import { type FC, type ReactNode, useState } from "react";

type BanFieldsProps = Readonly<{
  reasonLabel: string;
  durationLabel: string;
  initialReason: string;
  initialDuration: "1" | "keep";
  children: ReactNode;
}>;

export const BanFields: FC<BanFieldsProps> = ({
  reasonLabel,
  durationLabel,
  initialReason,
  initialDuration,
  children,
}) => {
  const [reason, setReason] = useState(initialReason);
  const [duration, setDuration] = useState<string>(initialDuration);

  return (
    <>
      <p>
        <label htmlFor="reason">{reasonLabel}</label>{" "}
        <input
          autoComplete="off"
          dir="auto"
          id="reason"
          maxLength={500}
          name="reason"
          onChange={(event) => setReason(event.currentTarget.value)}
          pattern=".*\S.*"
          required
          type="text"
          value={reason}
        />
      </p>
      <p>
        <label htmlFor="duration">{durationLabel}</label>{" "}
        <select
          id="duration"
          name="duration"
          onChange={(event) => setDuration(event.currentTarget.value)}
          value={duration}
        >
          {children}
        </select>
      </p>
    </>
  );
};
