import { INestApplication, ValidationPipe } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import { describe, beforeAll, beforeEach, afterAll, it, expect } from 'vitest';

import request from 'supertest';

import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('Authentication E2E', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const testUser = {
    email: 'test@example.com',
    password: 'DayBook123!',
    firstName: 'Test',
    lastName: 'User',
  };
  async function registerUser() {
    return request(app.getHttpServer())
      .post('/api/auth/register')
      .send(testUser)
      .expect(201);
  }

  async function loginUser() {
    return request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: testUser.email,
        password: testUser.password,
      })
      .expect(200);
  }

  async function createAuthenticatedUser() {
    await registerUser();

    const response = await loginUser();

    return response.body;
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();

    app.setGlobalPrefix('api');

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();

    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user', async () => {
      const response = await registerUser();

      expect(response.body.email).toBe(testUser.email);

      expect(response.body).not.toHaveProperty('passwordHash');

      const user = await prisma.user.findUnique({
        where: {
          email: testUser.email,
        },
      });

      expect(user).not.toBeNull();

      expect(user?.passwordHash).not.toBe(testUser.password);
    });

    it('should reject duplicate email', async () => {
      await registerUser();

      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send(testUser)
        .expect(409);
    });

    it('should reject invalid input', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          ...testUser,
          email: 'invalid-email',
          password: '123',
        })
        .expect(400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login and create a session', async () => {
      await registerUser();

      const response = await loginUser();

      expect(response.body.accessToken).toBeDefined();

      expect(response.body.refreshToken).toMatch(/^[a-f0-9]{64}$/);

      expect(response.body.user.email).toBe(testUser.email);

      const sessions = await prisma.session.findMany();

      expect(sessions).toHaveLength(1);

      expect(sessions[0].refreshTokenHash).not.toBe(response.body.refreshToken);

      expect(sessions[0].revokedAt).toBeNull();
    });

    it('should reject invalid credentials', async () => {
      await registerUser();

      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: 'WrongPassword123!',
        })
        .expect(401);

      expect(await prisma.session.count()).toBe(0);
    });
  });

  describe('GET /api/auth/me', () => {
    it('should return the authenticated user', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const response = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.email).toBe(testUser.email);

      expect(response.body).not.toHaveProperty('passwordHash');
    });

    it('should reject unauthenticated requests', async () => {
      await request(app.getHttpServer()).get('/api/auth/me').expect(401);
    });

    it('should reject invalid access tokens', async () => {
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });
  });
  describe('POST /api/auth/refresh', () => {
    it('should rotate the refresh token', async () => {
      const auth = await createAuthenticatedUser();

      const response = await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .send({
          refreshToken: auth.refreshToken,
        })
        .expect(200);

      expect(response.body.accessToken).toBeDefined();

      expect(response.body.refreshToken).not.toBe(auth.refreshToken);

      expect(await prisma.session.count()).toBe(1);
    });

    it('should reject a reused refresh token', async () => {
      const auth = await createAuthenticatedUser();

      await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .send({
          refreshToken: auth.refreshToken,
        })
        .expect(200);

      await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .send({
          refreshToken: auth.refreshToken,
        })
        .expect(401);
    });

    it('should reject an expired session', async () => {
      const auth = await createAuthenticatedUser();

      await prisma.session.updateMany({
        data: {
          expiresAt: new Date(0),
        },
      });

      await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .send({
          refreshToken: auth.refreshToken,
        })
        .expect(401);
    });
  });
  it('should allow only one concurrent refresh request', async () => {
    const auth = await createAuthenticatedUser();

    const refresh = () =>
      request(app.getHttpServer()).post('/api/auth/refresh').send({
        refreshToken: auth.refreshToken,
      });

    const responses = await Promise.all([refresh(), refresh()]);

    const statuses = responses
      .map((response) => response.status)
      .sort((a, b) => a - b);

    expect(statuses).toEqual([200, 401]);

    expect(await prisma.session.count()).toBe(1);
  });

  describe('POST /api/auth/logout', () => {
    it('should revoke the current session', async () => {
      const auth = await createAuthenticatedUser();

      await request(app.getHttpServer())
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${auth.accessToken}`)
        .expect(204);

      const session = await prisma.session.findFirst();

      expect(session).not.toBeNull();
      expect(session?.revokedAt).toBeInstanceOf(Date);

      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${auth.accessToken}`)
        .expect(401);

      await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .send({
          refreshToken: auth.refreshToken,
        })
        .expect(401);
    });

    it('should preserve other user sessions', async () => {
      const first = await createAuthenticatedUser();

      const second = (await loginUser()).body;

      await request(app.getHttpServer())
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${first.accessToken}`)
        .expect(204);

      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${second.accessToken}`)
        .expect(200);
    });
  });
  describe('POST /api/auth/logout-all', () => {
    it('should revoke all sessions of the user', async () => {
      await registerUser();

      const first = (await loginUser()).body;
      const second = (await loginUser()).body;
      const third = (await loginUser()).body;

      await request(app.getHttpServer())
        .post('/api/auth/logout-all')
        .set('Authorization', `Bearer ${first.accessToken}`)
        .expect(204);

      const activeSessions = await prisma.session.count({
        where: {
          revokedAt: null,
        },
      });

      expect(activeSessions).toBe(0);

      for (const auth of [first, second, third]) {
        await request(app.getHttpServer())
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${auth.accessToken}`)
          .expect(401);

        await request(app.getHttpServer())
          .post('/api/auth/refresh')
          .send({
            refreshToken: auth.refreshToken,
          })
          .expect(401);
      }
    });
  });
});
