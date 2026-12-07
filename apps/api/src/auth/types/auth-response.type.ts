import type { SafeUser } from '../../users/constants/user-select.constant.js';

export interface AuthResponse {
  accessToken: string;
  user: SafeUser;
}
