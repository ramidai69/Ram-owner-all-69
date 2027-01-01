import { checkAllDatabasesHealth as runPgHealthCheck } from './firestore-admin';

export function sanitizeErrorText(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown error');
  return raw
    .replace(/postgres(ql)?:\/\/[^\s'"]+/gi, '[postgres-url]')
    .replace(/password=[^\s&'"]+/gi, 'password=[redacted]')
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[redacted-key]')
    .slice(0, 180);
}

export async function checkAllDatabasesHealth() {
  return runPgHealthCheck();
}
