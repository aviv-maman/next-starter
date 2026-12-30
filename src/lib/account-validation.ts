import "server-only";
import { z } from "zod";

export const displayName = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[^\p{Cc}\p{Zl}\p{Zp}]+$/u);

export const sessionId = z.string().min(1).max(128);
