import { config } from 'dotenv';

const result = config({
  path: '.env.test',
  override: true,
});

if (result.error) {
  throw result.error;
}

process.env.NODE_ENV = 'test';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl || new URL(databaseUrl).pathname !== '/daybook_test_db') {
  throw new Error('E2E tests must use the test database');
}
