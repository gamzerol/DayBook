import { createHash, randomBytes } from 'node:crypto';

const REFRESH_TOKEN_BYTES = 32;

export function generateRefreshToken(): string {
  return randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
}

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function calculateRefreshTokenExpiration(
  expiresInSeconds: number,
): Date {
  if (!Number.isSafeInteger(expiresInSeconds) || expiresInSeconds <= 0) {
    throw new Error('Invalid refresh token expiration');
  }

  const expiresAt = new Date(Date.now() + expiresInSeconds * 1000);

  if (Number.isNaN(expiresAt.getTime())) {
    throw new Error('Invalid refresh token expiration date');
  }

  return expiresAt;
}
