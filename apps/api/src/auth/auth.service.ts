import { ConflictException, Injectable } from '@nestjs/common';

import * as argon2 from 'argon2';

import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service.js';

import type { SafeUser } from '../users/constants/user-select.constant.js';
import type { JwtPayload } from './types/jwt-payload.type.js';
import type { AuthResponse } from './types/auth-response.type.js';

import { RegisterDto } from './dto/register.dto.js';

import { UnauthorizedException } from '@nestjs/common';

import { LoginDto } from './dto/login.dto.js';

import { ConfigService } from '@nestjs/config';

import { SessionsService } from '../sessions/sessions.service.js';
import type { RefreshTokenDto } from './dto/refresh-token.dto.js';

import {
  generateRefreshToken,
  hashRefreshToken,
  calculateRefreshTokenExpiration,
} from './utils/refresh-token.util.js';
@Injectable()
export class AuthService {
  private readonly refreshTokenExpiresInSeconds: number;
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly sessionsService: SessionsService,
    private readonly configService: ConfigService,
  ) {
    const expiresInSeconds = Number(
      this.configService.getOrThrow<string>('REFRESH_TOKEN_EXPIRES_IN_SECONDS'),
    );

    // Validate configuration during initialization
    calculateRefreshTokenExpiration(expiresInSeconds);

    this.refreshTokenExpiresInSeconds = expiresInSeconds;
  }

  private async generateAccessToken(
    userId: string,
    email: string,
    sessionId: string,
  ): Promise<string> {
    const payload: JwtPayload = {
      sub: userId,
      email,
      sid: sessionId,
    };

    return this.jwtService.signAsync(payload);
  }
  async register(dto: RegisterDto): Promise<SafeUser> {
    const existingUser = await this.usersService.findByEmail(dto.email);

    if (existingUser) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

    return this.usersService.create({
      email: dto.email,
      passwordHash,
      firstName: dto.firstName,
      lastName: dto.lastName,
    });
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.usersService.findByEmailForAuth(dto.email);

    // A missing account still performs an Argon2 verification of equal cost.
    const dummyHash =
      '$argon2id$v=19$m=19456,t=2,p=1$6qlvmmy0tIo9vA3QB8lTjA$UFqqfEIPvAzV+vRfQt/KSipGq94SXu5xpJAwE+p3fIM';
    const isPasswordValid = await argon2.verify(
      user?.passwordHash ?? dummyHash,
      dto.password,
    );

    if (!user || !isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const safeUser = await this.usersService.findById(user.id);

    if (!safeUser) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const refreshToken = generateRefreshToken();

    const refreshTokenHash = hashRefreshToken(refreshToken);

    const expiresAt = calculateRefreshTokenExpiration(
      this.refreshTokenExpiresInSeconds,
    );

    const session = await this.sessionsService.create({
      userId: user.id,
      refreshTokenHash,
      expiresAt,
    });

    const accessToken = await this.generateAccessToken(
      user.id,
      user.email,
      session.id,
    );

    return {
      accessToken,
      refreshToken,
      refreshExpiresAt: expiresAt.toISOString(),
      user: safeUser,
    };
  }

  async refresh(dto: RefreshTokenDto): Promise<AuthResponse> {
    const currentRefreshTokenHash = hashRefreshToken(dto.refreshToken);

    const session = await this.sessionsService.findByRefreshTokenHash(
      currentRefreshTokenHash,
    );

    if (!session || !this.sessionsService.isActive(session)) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.usersService.findById(session.userId);

    if (!user) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const newRefreshToken = generateRefreshToken();

    const newRefreshTokenHash = hashRefreshToken(newRefreshToken);

    const accessToken = await this.generateAccessToken(
      user.id,
      user.email,
      session.id,
    );

    const isRotated = await this.sessionsService.rotate({
      sessionId: session.id,
      currentRefreshTokenHash,
      newRefreshTokenHash,
    });

    if (!isRotated) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return {
      accessToken,
      refreshToken: newRefreshToken,
      refreshExpiresAt: session.expiresAt.toISOString(),
      user,
    };
  }

  async logoutRefresh(dto: RefreshTokenDto): Promise<void> {
    const session = await this.sessionsService.findByRefreshTokenHash(
      hashRefreshToken(dto.refreshToken),
    );
    if (session) await this.sessionsService.revoke(session.id, session.userId);
  }

  async logout(userId: string, sessionId: string): Promise<void> {
    await this.sessionsService.revoke(sessionId, userId);
  }

  async logoutAll(userId: string): Promise<void> {
    await this.sessionsService.revokeAllByUserId(userId);
  }
}
