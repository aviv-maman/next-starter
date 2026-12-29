import "server-only";

// Server-side policy for the directory, user details and moderation. Rebuild after changes.
export const permissions = {
  ban: true,
  getUser: true,
  listSessions: true,
  listUsers: true,
  revokeAll: true,
  revokeSession: true,
  unban: true,
} as const;

type ModerationOperation = Exclude<
  keyof typeof permissions,
  "listUsers" | "getUser" | "listSessions"
>;

export function canModerate(operation: ModerationOperation): boolean {
  return (
    permissions.getUser &&
    permissions[operation] &&
    (operation !== "revokeSession" || permissions.listSessions)
  );
}
