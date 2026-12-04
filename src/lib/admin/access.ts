export function isAdminEmail(email: string | null | undefined, allowlist = process.env.ADMIN_EMAILS) {
  const address = email?.trim().toLowerCase();
  return Boolean(address && allowlist?.split(/[,\s]+/).some((entry) => entry.toLowerCase() === address));
}

export function hasAdminAccess(email: string | null | undefined, emailVerified: boolean) {
  return emailVerified && isAdminEmail(email);
}
