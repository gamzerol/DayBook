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

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  private async generateAccessToken(userId: string): Promise<string> {
    const payload: JwtPayload = {
      sub: userId,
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

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await argon2.verify(
      user.passwordHash,
      dto.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const safeUser: SafeUser = {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      timezone: user.timezone,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };

    const accessToken = await this.generateAccessToken(user.id);

    return {
      accessToken,
      user: safeUser,
    };
  }
}
