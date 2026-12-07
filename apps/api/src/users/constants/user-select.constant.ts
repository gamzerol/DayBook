import type { Prisma } from '../../generated/prisma/client.js';

export const safeUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  timezone: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export type SafeUser = Prisma.UserGetPayload<{
  select: typeof safeUserSelect;
}>;
