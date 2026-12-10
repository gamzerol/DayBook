import { Test } from '@nestjs/testing';

import { ConflictException, UnauthorizedException } from '@nestjs/common';

import { describe, beforeEach, it, expect, vi } from 'vitest';

import * as argon2 from 'argon2';

import { AuthService } from './auth.service.js';
import { UsersService } from '../users/users.service.js';
import { ConfigService } from '@nestjs/config';
import { SessionsService } from '../sessions/sessions.service.js';
import { hashRefreshToken } from './utils/refresh-token.util.js';
import { JwtService } from '@nestjs/jwt';

describe('AuthService', () => {
  let service: AuthService;

  const usersServiceMock = {
    findByEmail: vi.fn(),
    findByEmailForAuth: vi.fn(),
    create: vi.fn(),
    findById: vi.fn(),
  };

  const registerDto = {
    email: 'demo@example.com',
    password: 'DayBook123!',
    firstName: 'Demo',
    lastName: 'User',
  };

  const loginDto = {
    email: 'demo@example.com',
    password: 'DayBook123!',
  };

  const mockUser = {
    id: 'user-1',
    email: registerDto.email,
    firstName: registerDto.firstName,
    lastName: registerDto.lastName,
    timezone: 'UTC',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const jwtServiceMock = {
    signAsync: vi.fn(),
  };

  const sessionsServiceMock = {
    create: vi.fn(),
  };

  const configServiceMock = {
    getOrThrow: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    configServiceMock.getOrThrow.mockReturnValue('604800');

    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: usersServiceMock,
        },
        {
          provide: JwtService,
          useValue: jwtServiceMock,
        },
        {
          provide: SessionsService,
          useValue: sessionsServiceMock,
        },
        {
          provide: ConfigService,
          useValue: configServiceMock,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // Register
  describe('register', () => {
    it('should register a new user', async () => {
      usersServiceMock.findByEmail.mockResolvedValue(null);
      usersServiceMock.create.mockResolvedValue(mockUser);

      const result = await service.register(registerDto);

      expect(result).toEqual(mockUser);
      expect(result).not.toHaveProperty('passwordHash');

      expect(usersServiceMock.findByEmail).toHaveBeenCalledWith(
        registerDto.email,
      );

      expect(usersServiceMock.create).toHaveBeenCalledTimes(1);
    });

    it('should hash the password before creating a user', async () => {
      usersServiceMock.findByEmail.mockResolvedValue(null);
      usersServiceMock.create.mockResolvedValue(mockUser);

      await service.register(registerDto);

      const createInput = usersServiceMock.create.mock.calls[0][0];

      expect(createInput.passwordHash).not.toBe(registerDto.password);

      expect(createInput.passwordHash).toMatch(/^\$argon2id\$/);

      const isValid = await argon2.verify(
        createInput.passwordHash,
        registerDto.password,
      );

      expect(isValid).toBe(true);

      expect(createInput).not.toHaveProperty('password');

      expect(createInput).toEqual({
        email: registerDto.email,
        passwordHash: expect.any(String),
        firstName: registerDto.firstName,
        lastName: registerDto.lastName,
      });
    });

    it('should reject an already registered email', async () => {
      usersServiceMock.findByEmail.mockResolvedValue(mockUser);

      await expect(service.register(registerDto)).rejects.toThrow(
        ConflictException,
      );

      expect(usersServiceMock.create).not.toHaveBeenCalled();
    });

    it('should propagate user creation errors', async () => {
      usersServiceMock.findByEmail.mockResolvedValue(null);

      const error = new Error('Database unavailable');

      usersServiceMock.create.mockRejectedValue(error);

      await expect(service.register(registerDto)).rejects.toThrow(error);
    });
  });

  // Login
  describe('login', () => {
    let passwordHash: string;

    beforeEach(async () => {
      passwordHash = await argon2.hash(loginDto.password);
    });

    it('should return access token, refresh token and user on successful login', async () => {
      const loginDto = {
        email: 'demo@example.com',
        password: 'DayBook123!',
      };

      const passwordHash = await argon2.hash(loginDto.password);

      const mockUser = {
        id: 'user-1',
        email: loginDto.email,
        firstName: 'Demo',
        lastName: 'User',
        timezone: 'UTC',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      usersServiceMock.findByEmailForAuth.mockResolvedValue({
        ...mockUser,
        passwordHash,
      });

      usersServiceMock.findById.mockResolvedValue(mockUser);

      sessionsServiceMock.create.mockResolvedValue({
        id: 'session-1',
        userId: mockUser.id,
      });

      jwtServiceMock.signAsync.mockResolvedValue('mock-access-token');

      const result = await service.login(loginDto);

      expect(result.accessToken).toBe('mock-access-token');

      expect(result.refreshToken).toMatch(/^[a-f0-9]{64}$/);

      expect(result.user).toEqual(mockUser);

      expect(result.user).not.toHaveProperty('passwordHash');

      expect(sessionsServiceMock.create).toHaveBeenCalledWith({
        userId: mockUser.id,
        refreshTokenHash: hashRefreshToken(result.refreshToken),
        expiresAt: expect.any(Date),
      });

      expect(jwtServiceMock.signAsync).toHaveBeenCalledWith({
        sub: mockUser.id,
        email: mockUser.email,
        sid: 'session-1',
      });
    });
    it('should throw UnauthorizedException when password is invalid', async () => {
      const passwordHash = await argon2.hash('CorrectPassword123!');

      usersServiceMock.findByEmailForAuth.mockResolvedValue({
        id: 'user-1',
        email: 'demo@example.com',
        passwordHash,
      });

      await expect(
        service.login({
          email: 'demo@example.com',
          password: 'WrongPassword123!',
        }),
      ).rejects.toThrow(UnauthorizedException);

      expect(sessionsServiceMock.create).not.toHaveBeenCalled();

      expect(jwtServiceMock.signAsync).not.toHaveBeenCalled();
    });

    it('should throw UnauthorizedException when user does not exist', async () => {
      usersServiceMock.findByEmailForAuth.mockResolvedValue(null);

      await expect(
        service.login({
          email: 'unknown@example.com',
          password: 'DayBook123!',
        }),
      ).rejects.toThrow(UnauthorizedException);

      expect(sessionsServiceMock.create).not.toHaveBeenCalled();

      expect(jwtServiceMock.signAsync).not.toHaveBeenCalled();
    });
    it('should not generate an access token when session creation fails', async () => {
      const loginDto = {
        email: 'demo@example.com',
        password: 'DayBook123!',
      };

      const passwordHash = await argon2.hash(loginDto.password);

      const mockUser = {
        id: 'user-1',
        email: loginDto.email,
        firstName: 'Demo',
        lastName: 'User',
        timezone: 'UTC',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      usersServiceMock.findByEmailForAuth.mockResolvedValue({
        ...mockUser,
        passwordHash,
      });

      usersServiceMock.findById.mockResolvedValue(mockUser);

      sessionsServiceMock.create.mockRejectedValue(new Error('Database error'));

      await expect(service.login(loginDto)).rejects.toThrow('Database error');

      expect(jwtServiceMock.signAsync).not.toHaveBeenCalled();
    });
  });
});
