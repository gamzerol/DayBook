import type { SafeUser } from '../../users/constants/user-select.constant.js';

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: SafeUser;
}
