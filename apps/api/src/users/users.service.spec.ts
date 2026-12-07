import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';

import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from './users.service.js';
import { safeUserSelect } from './constants/user-select.constant.js';

describe('UsersService', () => {
  let service: UsersService;

  const prismaMock = {
    user: {
      create: vi.fn(),
      findUnique: vi.fn(),
    },
  };

  const mockUser = {
    id: 'user-1',
    email: 'abcd@example.com',
    firstName: 'John',
    lastName: 'Snow',
    timezone: 'Europe/Istanbul',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const createInput = {
    email: 'Abcd@example.com',
    passwordHash: 'hashed-password',
    firstName: 'John',
    lastName: 'Snow',
    timezone: 'Europe/Istanbul',
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should create a user with normalized email', async () => {
    prismaMock.user.create.mockResolvedValue(mockUser);
    const result = await service.create(createInput);

    expect(prismaMock.user.create).toHaveBeenCalledWith({
      data: {
        ...createInput,
        email: 'abcd@example.com',
      },
      select: safeUserSelect,
    });
    expect(result).toEqual(mockUser);
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('should find a user by email', async () => {
    prismaMock.user.findUnique.mockResolvedValue(mockUser);

    const result = await service.findByEmail('GAMZE@example.com');

    expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
      where: {
        email: 'gamze@example.com',
      },
      select: safeUserSelect,
    });

    expect(result).toEqual(mockUser);
  });

  it('should find a user by id', async () => {
    prismaMock.user.findUnique.mockResolvedValue(mockUser);

    const result = await service.findById('user-1');

    expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      select: safeUserSelect,
    });

    expect(result).toEqual(mockUser);
  });

  it('should return null when user does not exist', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    const result = await service.findByEmail('unknown@example.com');

    expect(result).toBeNull();
  });

  it('should include password hash for authentication', async () => {
    const authUser = {
      ...mockUser,
      passwordHash: 'hashed-password',
    };

    prismaMock.user.findUnique.mockResolvedValue(authUser);

    const result = await service.findByEmailForAuth('abcd@example.com');

    expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
      where: {
        email: 'abcd@example.com',
      },
      select: {
        ...safeUserSelect,
        passwordHash: true,
      },
    });

    expect(result?.passwordHash).toBe('hashed-password');
  });

  it('should throw conflict when email already exists', async () => {
    prismaMock.user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '7.10.1',
      }),
    );

    await expect(service.create(createInput)).rejects.toThrow(
      ConflictException,
    );
  });

  it('should propagate unexpected database errors', async () => {
    const error = new Error('Database unavailable');

    prismaMock.user.create.mockRejectedValue(error);

    await expect(service.create(createInput)).rejects.toThrow(error);
  });
});
