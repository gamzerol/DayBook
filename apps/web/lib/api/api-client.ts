import { ApiError } from "./api-error";
import type { User } from "@/lib/auth/types";
type Options = Omit<RequestInit, "body"> & { body?: unknown };
async function raw<T>(path: string, options: Options = {}): Promise<T> {
  const { body, ...rest } = options;
  const headers = new Headers(rest.headers);
  if (body !== undefined) headers.set("Content-Type", "application/json");
  const response = await fetch("/api" + path, {
    ...rest,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    credentials: "same-origin",
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(
      response.status,
      typeof data?.message === "string" ? data.message : "Request failed.",
      data,
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
let refreshing: Promise<User> | null = null;
async function authLock<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks)
    return await navigator.locks.request("daybook-session", fn);
  return fn();
}
function refresh() {
  if (!refreshing) {
    refreshing = authLock(() =>
      raw<User>("/auth/refresh", { method: "POST" }),
    ).finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}
export async function apiClient<T>(
  path: string,
  options: Options = {},
): Promise<T> {
  try {
    return await raw<T>(path, options);
  } catch (error) {
    if (
      !(error instanceof ApiError) ||
      error.status !== 401 ||
      [
        "/auth/login",
        "/auth/register",
        "/auth/refresh",
        "/auth/logout",
      ].includes(path)
    )
      throw error;
    try {
      await refresh();
    } catch (refreshError) {
      if (
        refreshError instanceof ApiError &&
        refreshError.status === 401 &&
        typeof window !== "undefined"
      ) {
        window.location.replace("/login");
      }
      throw refreshError;
    }
    return raw<T>(path, options);
  }
}
export function logout() {
  return authLock(() => raw<void>("/auth/logout", { method: "POST" }));
}
