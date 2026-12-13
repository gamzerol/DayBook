import { Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import type { Session } from '../generated/prisma/client.js';
import type { CreateSessionInput } from '../users/types/create-session-input.type.js';
import type { RotateSessionInput } from '../users/types/rotate-session-input.type.js';
@Injectable()
export class SessionsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateSessionInput): Promise<Session> {
    return this.prisma.session.create({
      data: {
        userId: input.userId,
        refreshTokenHash: input.refreshTokenHash,
        expiresAt: input.expiresAt,
      },
    });
  }

  async findById(sessionId: string): Promise<Session | null> {
    return this.prisma.session.findUnique({
      where: {
        id: sessionId,
      },
    });
  }

  async findByRefreshTokenHash(
    refreshTokenHash: string,
  ): Promise<Session | null> {
    return this.prisma.session.findUnique({
      where: {
        refreshTokenHash,
      },
    });
  }

  isActive(session: Pick<Session, 'expiresAt' | 'revokedAt'>): boolean {
    return session.revokedAt === null && session.expiresAt > new Date();
  }

  async rotate(input: RotateSessionInput): Promise<boolean> {
    const result = await this.prisma.session.updateMany({
      where: {
        id: input.sessionId,
        refreshTokenHash: input.currentRefreshTokenHash,
        revokedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      data: {
        refreshTokenHash: input.newRefreshTokenHash,
      },
    });

    return result.count === 1;
  }

  async revoke(sessionId: string, userId: string): Promise<boolean> {
    const result = await this.prisma.session.updateMany({
      where: {
        id: sessionId,
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return result.count === 1;
  }

  async revokeAllByUserId(userId: string): Promise<number> {
    const result = await this.prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return result.count;
  }
}
