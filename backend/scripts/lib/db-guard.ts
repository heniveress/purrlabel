export function getDatabaseName(
  databaseUrl: string | undefined,
): string | null {
  if (!databaseUrl) return null;
  try {
    const url = new URL(databaseUrl);
    const name = url.pathname.replace(/^\//, '');
    return name.length > 0 ? name : null;
  } catch {
    return null;
  }
}

// True only when DATABASE_URL points at a "*_security" database.
export function isSecurityDatabase(databaseUrl: string | undefined): boolean {
  const name = getDatabaseName(databaseUrl);
  return name !== null && name.endsWith('_security');
}

//Aborts the process (exit code 1) unless DATABASE_URL is a security database
export function assertSecurityDatabase(databaseUrl: string | undefined): void {
  if (isSecurityDatabase(databaseUrl)) return;

  const name =
    getDatabaseName(databaseUrl) ??
    '(DATABASE_URL is missing or not a valid URL)';
  console.error(
    `Refusing to run: DATABASE_URL points at "${name}", not a "*_security" database.\n` +
      'This script only ever runs against the course security database. Aborting without making any changes.',
  );
  process.exit(1);
}
