import { createHash } from 'node:crypto';

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

import {
  generateRefreshToken,
  hashRefreshToken,
  calculateRefreshTokenExpiration,
} from './refresh-token.util.js';

describe('Refresh Token Utilities', () => {
  describe('generateRefreshToken', () => {
    it('should generate a refresh token', () => {
      const token = generateRefreshToken();

      expect(typeof token).toBe('string');
      expect(token).toHaveLength(64);
    });

    it('should generate a hexadecimal token', () => {
      const token = generateRefreshToken();

      expect(token).toMatch(/^[a-f0-9]{64}$/);
    });

    it('should generate different tokens on each call', () => {
      const firstToken = generateRefreshToken();
      const secondToken = generateRefreshToken();

      expect(firstToken).not.toBe(secondToken);
    });
  });

  describe('hashRefreshToken', () => {
    it('should generate a SHA-256 hash', () => {
      const token = 'test-refresh-token';

      const expectedHash = createHash('sha256')
        .update(token, 'utf8')
        .digest('hex');

      expect(hashRefreshToken(token)).toBe(expectedHash);
    });

    it('should return a 64-character hexadecimal hash', () => {
      const token = generateRefreshToken();
      const hash = hashRefreshToken(token);

      expect(hash).toHaveLength(64);
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
    });

    it('should return the same hash for the same token', () => {
      const token = generateRefreshToken();

      expect(hashRefreshToken(token)).toBe(hashRefreshToken(token));
    });

    it('should return different hashes for different tokens', () => {
      const firstHash = hashRefreshToken('token-one');
      const secondHash = hashRefreshToken('token-two');

      expect(firstHash).not.toBe(secondHash);
    });

    it('should not return the original token', () => {
      const token = generateRefreshToken();

      expect(hashRefreshToken(token)).not.toBe(token);
    });
  });

  describe('calculateRefreshTokenExpiration', () => {
    const now = new Date('2026-12-10T12:00:00Z');

    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(now);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should calculate a seven-day expiration date', () => {
      const result = calculateRefreshTokenExpiration(604800);

      expect(result).toEqual(new Date('2026-12-17T12:00:00Z'));
    });

    it('should calculate expiration using seconds', () => {
      const result = calculateRefreshTokenExpiration(60);

      expect(result.getTime()).toBe(now.getTime() + 60_000);
    });

    it.each([0, -1, 1.5, NaN, Infinity])(
      'should reject invalid expiration value: %s',
      (value) => {
        expect(() => calculateRefreshTokenExpiration(value)).toThrow(
          'Invalid refresh token expiration',
        );
      },
    );

    it('should reject an expiration outside the valid date range', () => {
      expect(() =>
        calculateRefreshTokenExpiration(Number.MAX_SAFE_INTEGER),
      ).toThrow('Invalid refresh token expiration date');
    });
  });
});
