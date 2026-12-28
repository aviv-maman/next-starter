import { test as base } from "@playwright/test";
import { browserURL } from "../env.ts";

export const test = base.extend({ baseURL: browserURL(true) });
