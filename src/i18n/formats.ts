import type { Formats } from "next-intl";

export const FORMATS = {
  dateTime: {
    date: { dateStyle: "medium" },
    dateTime: { dateStyle: "medium", timeStyle: "short" },
    time: { timeStyle: "short" },
    utcTimestamp: { dateStyle: "medium", timeStyle: "long", timeZone: "UTC" },
  },
  number: {
    percentage: { style: "percent" },
  },
} satisfies Formats;
