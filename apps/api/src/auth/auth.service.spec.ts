import { Test } from '@nestjs/testing';

import { ConflictException, UnauthorizedException } from '@nestjs/common';

import { describe, beforeEach, it, expect, vi } from 'vitest';

import * as argon2 from 'argon2';

import { AuthService } from './auth.service.js';
import { UsersService } from '../users/users.service.js';

describe('AuthService', () => {
  let service: AuthService;

  const usersServiceMock = {
    findByEmail: vi.fn(),
    findByEmailForAuth: vi.fn(),
    create: vi.fn(),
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

  beforeEach(async () => {
    vi.resetAllMocks();

    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: usersServiceMock,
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

    it('should authenticate a user with valid credentials', async () => {
      usersServiceMock.findByEmailForAuth.mockResolvedValue({
        ...mockUser,
        passwordHash,
      });

      const result = await service.login(loginDto);

      expect(usersServiceMock.findByEmailForAuth).toHaveBeenCalledWith(
        loginDto.email,
      );

      expect(result).toEqual(mockUser);

      expect(result).not.toHaveProperty('passwordHash');
    });

    it('should reject an incorrect password', async () => {
      usersServiceMock.findByEmailForAuth.mockResolvedValue({
        ...mockUser,
        passwordHash,
      });

      await expect(
        service.login({
          ...loginDto,
          password: 'wrong-password',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should reject an unregistered email', async () => {
      usersServiceMock.findByEmailForAuth.mockResolvedValue(null);

      await expect(service.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should propagate unexpected database errors', async () => {
      const error = new Error('Database unavailable');

      usersServiceMock.findByEmailForAuth.mockRejectedValue(error);

      await expect(service.login(loginDto)).rejects.toThrow(error);
    });
  });
});
