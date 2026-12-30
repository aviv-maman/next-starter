import { z } from "zod";
import { closeDb } from "../src/db/client.ts";
import { issueInvitation, revokeInvitation } from "../src/db/invitations.ts";

const args = process.argv.slice(2);
const revoke = z.tuple([z.literal("revoke"), z.uuid()]).safeParse(args);
try {
  if (args.length === 0) {
    const { id, code, expiresAt } = await issueInvitation();
    process.stdout.write(`ID ${id}\nExpires ${expiresAt.toISOString()}\nCode ${code}\n`);
  } else if (revoke.success) {
    const revoked = await revokeInvitation(revoke.data[1]);
    process.stdout.write(revoked ? "Invitation revoked.\n" : "Invitation not found.\n");
    if (!revoked) process.exitCode = 1;
  } else {
    process.stderr.write("Usage: npm run invite [-- revoke <id>]\n");
    process.exitCode = 1;
  }
} catch {
  process.stderr.write("Invitation command failed. Check DATABASE_URL, migrations and grants.\n");
  process.exitCode = 1;
} finally {
  await closeDb();
}
