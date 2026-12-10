export interface RotateSessionInput {
  sessionId: string;
  currentRefreshTokenHash: string;
  newRefreshTokenHash: string;
}
