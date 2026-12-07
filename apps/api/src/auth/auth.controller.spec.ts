import { Test } from '@nestjs/testing';

import { describe, beforeEach, it, expect, vi } from 'vitest';

import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

describe('AuthController', () => {
  let controller: AuthController;

  const authServiceMock = {
    register: vi.fn(),
    login: vi.fn(),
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
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: authServiceMock,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // Register
  describe('register', () => {
    it('should delegate registration to AuthService', async () => {
      authServiceMock.register.mockResolvedValue(mockUser);

      const result = await controller.register(registerDto);

      expect(authServiceMock.register).toHaveBeenCalledWith(registerDto);

      expect(authServiceMock.register).toHaveBeenCalledTimes(1);

      expect(result).toEqual(mockUser);
    });

    it('should propagate registration errors', async () => {
      const error = new Error('Registration failed');

      authServiceMock.register.mockRejectedValue(error);

      await expect(controller.register(registerDto)).rejects.toThrow(error);
    });
  });

  // Login
  describe('login', () => {
    it('should delegate login to AuthService', async () => {
      authServiceMock.login.mockResolvedValue(mockUser);

      const result = await controller.login(loginDto);

      expect(authServiceMock.login).toHaveBeenCalledWith(loginDto);

      expect(authServiceMock.login).toHaveBeenCalledTimes(1);

      expect(result).toEqual(mockUser);
    });

    it('should propagate login errors', async () => {
      const error = new Error('Login failed');

      authServiceMock.login.mockRejectedValue(error);

      await expect(controller.login(loginDto)).rejects.toThrow(error);
    });
  });

  describe('getMe', () => {
    it('should return the authenticated user', () => {
      const result = controller.getMe(mockUser);

      expect(result).toEqual(mockUser);
      expect(result).not.toHaveProperty('passwordHash');
    });
  });
});
