import { randomBytes } from "node:crypto";
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";

const directory = new URL("../.docker-secrets/", import.meta.url);
const password = new URL("postgres-password", directory);

// Keep the directory private. The container's postgres user must be able to read the mounted file.
mkdirSync(directory, { mode: 0o700 });
writeFileSync(password, randomBytes(32).toString("hex"), { flag: "wx" });
if (process.platform !== "win32") chmodSync(password, 0o444);
