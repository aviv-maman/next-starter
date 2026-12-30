import "server-only";

// Server-side policy for the directory, user details and moderation. Rebuild after changes.
export const permissions = {
  ban: true,
  editBan: false,
  getUser: true,
  listSessions: true,
  listUsers: true,
  revokeAll: true,
  revokeSession: true,
  unban: true,
  updateDisplayName: false,
} as const;

export type ModerationOperation = Exclude<
  keyof typeof permissions,
  "listUsers" | "getUser" | "listSessions"
>;

export function canModerate(operation: ModerationOperation): boolean {
  if (!permissions.getUser || !permissions[operation]) return false;
  if (operation === "revokeSession") return permissions.listSessions;
  // Editing the expiry can either extend or shorten the restriction.
  if (operation === "editBan") return permissions.ban && permissions.unban;

  return true;
}
