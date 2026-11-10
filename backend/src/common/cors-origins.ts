// The browser origins allowed to call the API with credentials (CORS in
// main.ts) — the same list decides which requests get the refresh token as
// a cookie rather than in the body (auth/auth-cookie.ts).
export function corsOrigins(
  value = process.env.CORS_ORIGINS ??
    'http://localhost:3000,http://localhost:3001',
): string[] {
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}
