export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}
export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: string;
  user: User;
}
