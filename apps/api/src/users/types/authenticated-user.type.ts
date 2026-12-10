import type { SafeUser } from '../../users/constants/user-select.constant.js';

export type AuthenticatedUser = SafeUser & {
  sessionId: string;
};
