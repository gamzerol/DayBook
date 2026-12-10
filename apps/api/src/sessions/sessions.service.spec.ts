import { Test } from '@nestjs/testing';
import { describe, beforeEach, afterEach, it, expect, vi } from 'vitest';

import { SessionsService } from './sessions.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

import type { Session } from '../generated/prisma/client.js';

describe('SessionsService', () => {
  let service: SessionsService;

  const prismaMock = {
    session: {
      create: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
  };

  const now = new Date('2026-12-10T12:00:00Z');

  const mockSession: Session = {
    id: 'session-1',
    userId: 'user-1',
    refreshTokenHash: 'current-token-hash',
    expiresAt: new Date('2026-12-17T12:00:00Z'),
    revokedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(now);

    const module = await Test.createTestingModule({
      providers: [
        SessionsService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    service = module.get<SessionsService>(SessionsService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a new session', async () => {
      const input = {
        userId: mockSession.userId,
        refreshTokenHash: mockSession.refreshTokenHash,
        expiresAt: mockSession.expiresAt,
      };

      prismaMock.session.create.mockResolvedValue(mockSession);

      const result = await service.create(input);

      expect(prismaMock.session.create).toHaveBeenCalledWith({ data: input });

      expect(result).toEqual(mockSession);
    });
  });

  describe('findById', () => {
    it('should find a session by id', async () => {
      prismaMock.session.findUnique.mockResolvedValue(mockSession);

      const result = await service.findById(mockSession.id);

      expect(prismaMock.session.findUnique).toHaveBeenCalledWith({
        where: { id: mockSession.id },
      });

      expect(result).toEqual(mockSession);
    });

    it('should return null for a missing session', async () => {
      prismaMock.session.findUnique.mockResolvedValue(null);

      expect(await service.findById('missing-id')).toBeNull();
    });
  });

  describe('findByRefreshTokenHash', () => {
    it('should find a session by token hash', async () => {
      prismaMock.session.findUnique.mockResolvedValue(mockSession);

      const result = await service.findByRefreshTokenHash(
        mockSession.refreshTokenHash,
      );

      expect(prismaMock.session.findUnique).toHaveBeenCalledWith({
        where: {
          refreshTokenHash: mockSession.refreshTokenHash,
        },
      });

      expect(result).toEqual(mockSession);
    });

    it('should return null for an unknown token hash', async () => {
      prismaMock.session.findUnique.mockResolvedValue(null);

      expect(await service.findByRefreshTokenHash('unknown-hash')).toBeNull();
    });
  });

  describe('isActive', () => {
    it('should return true for an active session', () => {
      expect(service.isActive(mockSession)).toBe(true);
    });

    it('should return false for an expired session', () => {
      expect(
        service.isActive({
          ...mockSession,
          expiresAt: new Date('2026-12-09T12:00:00Z'),
        }),
      ).toBe(false);
    });

    it('should return false at the exact expiration time', () => {
      expect(
        service.isActive({
          ...mockSession,
          expiresAt: now,
        }),
      ).toBe(false);
    });

    it('should return false for a revoked session', () => {
      expect(
        service.isActive({
          ...mockSession,
          revokedAt: now,
        }),
      ).toBe(false);
    });
  });

  describe('rotate', () => {
    const input = {
      sessionId: 'session-1',
      currentRefreshTokenHash: 'current-token-hash',
      newRefreshTokenHash: 'new-token-hash',
    };

    it('should rotate a valid refresh token', async () => {
      prismaMock.session.updateMany.mockResolvedValue({
        count: 1,
      });

      expect(await service.rotate(input)).toBe(true);

      expect(prismaMock.session.updateMany).toHaveBeenCalledWith({
        where: {
          id: input.sessionId,
          refreshTokenHash: input.currentRefreshTokenHash,
          revokedAt: null,
          expiresAt: {
            gt: now,
          },
        },
        data: {
          refreshTokenHash: input.newRefreshTokenHash,
        },
      });
    });

    it('should return false when rotation fails', async () => {
      prismaMock.session.updateMany.mockResolvedValue({
        count: 0,
      });

      expect(await service.rotate(input)).toBe(false);
    });
  });

  describe('revoke', () => {
    it('should revoke a session', async () => {
      prismaMock.session.updateMany.mockResolvedValue({
        count: 1,
      });

      expect(await service.revoke(mockSession.id)).toBe(true);

      expect(prismaMock.session.updateMany).toHaveBeenCalledWith({
        where: {
          id: mockSession.id,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });
    });

    it('should return false for a missing or revoked session', async () => {
      prismaMock.session.updateMany.mockResolvedValue({
        count: 0,
      });

      expect(await service.revoke(mockSession.id)).toBe(false);
    });
  });

  describe('revokeAllByUserId', () => {
    it('should revoke all user sessions', async () => {
      prismaMock.session.updateMany.mockResolvedValue({
        count: 3,
      });

      expect(await service.revokeAllByUserId(mockSession.userId)).toBe(3);

      expect(prismaMock.session.updateMany).toHaveBeenCalledWith({
        where: {
          userId: mockSession.userId,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });
    });

    it('should return zero when no sessions match', async () => {
      prismaMock.session.updateMany.mockResolvedValue({
        count: 0,
      });

      expect(await service.revokeAllByUserId(mockSession.userId)).toBe(0);
    });
  });
});
