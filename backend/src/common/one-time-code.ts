import { createHash, randomInt, timingSafeEqual } from 'crypto';

// The 6-digit codes mailed to confirm a sensitive step (a withdrawal, the
// deletion of an account without a password). Only a hash is stored, salted
// with the row's id so equal codes never share a hash.

export function newOneTimeCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

export function hashOneTimeCode(id: number, code: string): string {
  return createHash('sha256').update(`${id}:${code}`).digest('hex');
}

export function sameOneTimeCodeHash(a: string, b: string): boolean {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
}

// Masked, e.g. "ng***@example.com" — enough to say where to look.
export function maskEmail(email: string): string {
  const [name, domain] = email.split('@');
  if (!domain) return email;
  return `${name.slice(0, 2)}***@${domain}`;
}
