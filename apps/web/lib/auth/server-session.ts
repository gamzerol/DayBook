import "server-only";
import type { NextResponse } from "next/server";
import type { AuthResponse } from "./types";
export const ACCESS_COOKIE = "daybook_access_token";
export const REFRESH_COOKIE = "daybook_refresh_token";
const options = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
export function setSession(response: NextResponse, data: AuthResponse) {
  // The server-issued JWT is used here solely to set its cookie lifetime; only Nest verifies it.
  const payload = JSON.parse(
    Buffer.from(data.accessToken.split(".")[1], "base64url").toString("utf8"),
  ) as { exp: number };
  const accessExpiry = new Date(payload.exp * 1000);
  const refreshExpiry = new Date(data.refreshExpiresAt);
  if (
    !Number.isFinite(accessExpiry.getTime()) ||
    !Number.isFinite(refreshExpiry.getTime())
  )
    throw new Error("Invalid session expiry.");
  response.cookies.set(ACCESS_COOKIE, data.accessToken, {
    ...options,
    expires: accessExpiry,
  });
  response.cookies.set(REFRESH_COOKIE, data.refreshToken, {
    ...options,
    expires: refreshExpiry,
  });
  return response;
}
export function clearSession(response: NextResponse) {
  response.cookies.set(ACCESS_COOKIE, "", { ...options, maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { ...options, maxAge: 0 });
  return response;
}
