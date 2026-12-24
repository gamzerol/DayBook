import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { dateKey, DAY_MS } from '../src/common/dates.js';

describe('DayBook planner (PostgreSQL)', () => {
  let app: INestApplication;
  let db: PrismaService;
  let owner: { id: string; token: string };
  let member: { id: string; token: string };
  let stranger: { id: string; token: string };
  const emailPrefix = `planner-${Date.now()}`;
  const today = dateKey(new Date());
  const tomorrow = dateKey(new Date(Date.now() + DAY_MS));
  const event = {
    title: 'Planning meeting',
    startsAt: tomorrow + 'T10:00:00Z',
    endsAt: tomorrow + 'T11:00:00Z',
  };
  const range = `/api/events?start=${tomorrow}T00:00:00Z&end=${tomorrow}T23:59:59Z`;
  const http = () => request(app.getHttpServer());
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  async function signup(name: string) {
    const email = `${emailPrefix}-${name}@example.com`;
    const password = 'DayBookTest123!';
    const user = await http()
      .post('/api/auth/register')
      .send({ email, password, firstName: name, lastName: 'Test' })
      .expect(201);
    const login = await http()
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);
    return {
      id: user.body.id as string,
      token: login.body.accessToken as string,
    };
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
    db = app.get(PrismaService);
    owner = await signup('owner');
    member = await signup('member');
    stranger = await signup('stranger');
  });
  afterAll(async () => {
    if (app) {
      if (db)
        await db.user.deleteMany({
          where: { email: { startsWith: emailPrefix } },
        });
      await app.close();
    }
  });
  it('guards every planner API and creates exactly one private calendar', async () => {
    await http().get('/api/tasks').expect(401);
    const [a, b] = await Promise.all([
      http().get('/api/calendars').set(auth(owner.token)),
      http().get('/api/calendars').set(auth(owner.token)),
    ]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(
      a.body.filter((c: { isPersonal: boolean }) => c.isPersonal),
    ).toHaveLength(1);
    expect(a.body[0].id).toBe(b.body[0].id);
  });
  it('isolates private tasks, validates input, and preserves completion time on repeated completion', async () => {
    await http()
      .post('/api/tasks')
      .set(auth(owner.token))
      .send({ title: '  ' })
      .expect(400);
    const created = await http()
      .post('/api/tasks')
      .set(auth(owner.token))
      .send({ title: 'Private task', priority: 'HIGH', dueDate: today })
      .expect(201);
    const id = created.body.id as string;
    await http()
      .put('/api/tasks/' + id)
      .set(auth(member.token))
      .send({ title: 'Not mine' })
      .expect(404);
    await http()
      .delete('/api/tasks/' + id)
      .set(auth(stranger.token))
      .expect(404);
    const list = await http()
      .get('/api/tasks')
      .set(auth(member.token))
      .expect(200);
    expect(list.body.items).toHaveLength(0);
    const done = await http()
      .patch('/api/tasks/' + id + '/status')
      .set(auth(owner.token))
      .send({ status: 'DONE' })
      .expect(200);
    const repeat = await http()
      .patch('/api/tasks/' + id + '/status')
      .set(auth(owner.token))
      .send({ status: 'DONE' })
      .expect(200);
    expect(done.body.completedAt).toBe(repeat.body.completedAt);
  });
  it('enforces shared calendar invitation, viewer/editor permissions and revocation', async () => {
    const calendar = await http()
      .post('/api/calendars')
      .set(auth(owner.token))
      .send({ name: 'Team calendar' })
      .expect(201);
    const id = calendar.body.id as string;
    const ev = await http()
      .post(`/api/calendars/${id}/events`)
      .set(auth(owner.token))
      .send(event)
      .expect(201);
    await http()
      .post(`/api/calendars/${id}/members`)
      .set(auth(owner.token))
      .send({ email: `${emailPrefix}-member@example.com`, role: 'VIEWER' })
      .expect(204);
    const before = await http().get(range).set(auth(member.token)).expect(200);
    expect(before.body).toHaveLength(0);
    await http()
      .post(`/api/calendars/${id}/accept`)
      .set(auth(stranger.token))
      .expect(404);
    await http()
      .post(`/api/calendars/${id}/accept`)
      .set(auth(member.token))
      .expect(204);
    const after = await http().get(range).set(auth(member.token)).expect(200);
    expect(after.body.map((e: { id: string }) => e.id)).toContain(ev.body.id);
    await http()
      .put('/api/events/' + ev.body.id)
      .set(auth(member.token))
      .send({ ...event, title: 'Forbidden' })
      .expect(404);
    await http()
      .patch(`/api/calendars/${id}/members/${member.id}`)
      .set(auth(member.token))
      .send({ role: 'EDITOR' })
      .expect(404);
    await http()
      .patch(`/api/calendars/${id}/members/${member.id}`)
      .set(auth(owner.token))
      .send({ role: 'EDITOR' })
      .expect(204);
    await http()
      .put('/api/events/' + ev.body.id)
      .set(auth(member.token))
      .send({ ...event, title: 'Edited' })
      .expect(204);
    await http()
      .post(`/api/calendars/${id}/events`)
      .set(auth(member.token))
      .send({ ...event, endsAt: event.startsAt })
      .expect(400);
    await http()
      .delete(`/api/calendars/${id}/members/${member.id}`)
      .set(auth(owner.token))
      .expect(204);
    const revoked = await http().get(range).set(auth(member.token)).expect(200);
    expect(revoked.body).toHaveLength(0);
    await http()
      .delete('/api/events/' + ev.body.id)
      .set(auth(member.token))
      .expect(404);
  });
  it('uses idempotent habit check-ins, rejects future dates, and keeps archived history for insights', async () => {
    const habit = await http()
      .post('/api/habits')
      .set(auth(owner.token))
      .send({ name: 'Read', weekdays: [0, 1, 2, 3, 4, 5, 6] })
      .expect(201);
    const id = habit.body.id as string;
    await http()
      .put(`/api/habits/${id}/logs`)
      .set(auth(member.token))
      .send({ date: today, completed: true })
      .expect(404);
    await http()
      .put(`/api/habits/${id}/logs`)
      .set(auth(owner.token))
      .send({ date: tomorrow, completed: true })
      .expect(400);
    await http()
      .put(`/api/habits/${id}/logs`)
      .set(auth(owner.token))
      .send({ date: today, completed: true })
      .expect(204);
    await http()
      .put(`/api/habits/${id}/logs`)
      .set(auth(owner.token))
      .send({ date: today, completed: true })
      .expect(204);
    expect(await db.habitLog.count({ where: { habitId: id } })).toBe(1);
    const habits = await http()
      .get(`/api/habits?start=${today}&end=${today}`)
      .set(auth(owner.token))
      .expect(200);
    expect(habits.body[0].streak).toBe(1);
    await http()
      .delete('/api/habits/' + id)
      .set(auth(owner.token))
      .expect(204);
    const insights = await http()
      .get('/api/insights?days=7')
      .set(auth(owner.token))
      .expect(200);
    expect(insights.body.series).toHaveLength(7);
    expect(insights.body.totals.habitRate).toBe(100);
    expect(insights.body.totals.tasks).toBe(1);
    const empty = await http()
      .get('/api/insights?days=7')
      .set(auth(stranger.token))
      .expect(200);
    expect(empty.body.totals.plannedMinutes).toBe(0);
    expect(empty.body.totals.habitRate).toBeNull();
  });
  it('applies only authorized non-overlapping plan blocks and rejects reapplication', async () => {
    const task = await http()
      .post('/api/tasks')
      .set(auth(owner.token))
      .send({ title: 'Focus time' })
      .expect(201);
    const dto = {
      start: tomorrow + 'T12:00:00Z',
      end: tomorrow + 'T17:00:00Z',
      blocks: [
        {
          taskId: task.body.id,
          startsAt: tomorrow + 'T13:00:00Z',
          endsAt: tomorrow + 'T14:00:00Z',
        },
      ],
    };
    await http()
      .post('/api/ai-planner/apply')
      .set(auth(member.token))
      .send(dto)
      .expect(400);
    await http()
      .post('/api/ai-planner/apply')
      .set(auth(owner.token))
      .send(dto)
      .expect(201);
    await http()
      .post('/api/ai-planner/apply')
      .set(auth(owner.token))
      .send(dto)
      .expect(409);
    const overview = await http()
      .get('/api/overview')
      .set(auth(owner.token))
      .expect(200);
    expect(
      overview.body.events.some(
        (e: { title: string }) => e.title === 'Focus time',
      ),
    ).toBe(true);
  });
  it('updates timezone and rejects invalid zones', async () => {
    await http()
      .put('/api/profile')
      .set(auth(owner.token))
      .send({ firstName: 'Day', lastName: 'Book', timezone: 'Wrong/Zone' })
      .expect(400);
    const res = await http()
      .put('/api/profile')
      .set(auth(owner.token))
      .send({ firstName: 'Day', lastName: 'Book', timezone: 'Europe/Istanbul' })
      .expect(200);
    expect(res.body.timezone).toBe('Europe/Istanbul');
    expect(res.body.passwordHash).toBeUndefined();
  });

  it('reports an unconfigured AI provider without calling an external service', async () => {
    const original = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = '';
    try {
      await http()
        .post('/api/ai-planner/draft')
        .set(auth(owner.token))
        .send({
          start: tomorrow + 'T15:00:00Z',
          end: tomorrow + 'T17:00:00Z',
          prompt: 'Prioritize a task',
        })
        .expect(503);
    } finally {
      if (original === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = original;
    }
  });
});
