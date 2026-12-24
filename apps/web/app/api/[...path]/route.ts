import { NextRequest, NextResponse } from "next/server";
import { serverApi } from "@/lib/api/server-api-client";
import { ApiError } from "@/lib/api/api-error";
import { handleRouteError } from "@/lib/api/route-error";
import { assertSameOrigin, readJsonBody } from "@/lib/api/request-security";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  clearSession,
  setSession,
} from "@/lib/auth/server-session";
import type { AuthResponse, User } from "@/lib/auth/types";
import { loginSchema } from "@/features/auth/schemas/login.schema";
import { registerSchema } from "@/features/auth/schemas/register.schema";

type Context = { params: Promise<{ path: string[] }> };
const noStore = { "Cache-Control": "no-store" };
const json = (value: unknown, status = 200) =>
  NextResponse.json(value, { status, headers: noStore });
const empty = () => new NextResponse(null, { status: 204, headers: noStore });
const unauthorized = () => new ApiError(401, "Please sign in.");
const permitted: Record<string, RegExp[]> = {
  GET: [
    /^auth\/me$/,
    /^calendars$/,
    /^calendars\/invitations$/,
    /^calendars\/[^/]+\/members$/,
    /^events$/,
    /^tasks$/,
    /^habits$/,
    /^overview$/,
    /^insights$/,
  ],
  POST: [
    /^calendars$/,
    /^calendars\/[^/]+\/(accept|members|events)$/,
    /^tasks$/,
    /^habits$/,
    /^ai-planner\/(draft|apply)$/,
    /^auth\/logout-all$/,
  ],
  PUT: [
    /^calendars\/[^/]+$/,
    /^events\/[^/]+$/,
    /^tasks\/[^/]+$/,
    /^habits\/[^/]+(?:\/logs)?$/,
    /^profile$/,
  ],
  PATCH: [/^calendars\/[^/]+\/members\/[^/]+$/, /^tasks\/[^/]+\/status$/],
  DELETE: [
    /^calendars\/[^/]+(?:\/members\/[^/]+)?$/,
    /^events\/[^/]+$/,
    /^tasks\/[^/]+$/,
    /^habits\/[^/]+$/,
  ],
};
async function handler(request: NextRequest, context: Context) {
  try {
    const method = request.method;
    const { path } = await context.params;
    // Only simple known route segments; never proxy arbitrary URLs or traversal.
    if (path.some((part) => !/^[a-zA-Z0-9_-]+$/.test(part)))
      throw new ApiError(404, "Not found.");
    const route = path.join("/");
    const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
    const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
    if (method !== "GET") assertSameOrigin(request);
    if (method === "POST" && route === "auth/register") {
      const parsed = registerSchema.safeParse(await readJsonBody(request));
      if (!parsed.success)
        throw new ApiError(
          400,
          parsed.error.issues[0]?.message ?? "Invalid registration.",
        );
      const { firstName, lastName, email, password } = parsed.data;
      const user = await serverApi<User>("/auth/register", {
        method,
        body: JSON.stringify({ firstName, lastName, email, password }),
      });
      return json(user, 201);
    }
    if (method === "POST" && route === "auth/login") {
      const parsed = loginSchema.safeParse(await readJsonBody(request));
      if (!parsed.success)
        throw new ApiError(
          400,
          parsed.error.issues[0]?.message ?? "Invalid login.",
        );
      const data = await serverApi<AuthResponse>("/auth/login", {
        method,
        body: JSON.stringify(parsed.data),
      });
      return setSession(json(data.user), data);
    }
    if (method === "POST" && route === "auth/refresh") {
      // A second tab may already have rotated the cookie; a valid access token needs no new rotation.
      if (accessToken) {
        try {
          return json(await serverApi<User>("/auth/me", { accessToken }));
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 401) throw error;
        }
      }
      if (!refreshToken) throw unauthorized();
      const data = await serverApi<AuthResponse>("/auth/refresh", {
        method,
        body: JSON.stringify({ refreshToken }),
      });
      return setSession(json(data.user), data);
    }
    if (method === "POST" && route === "auth/logout") {
      let revoked = false;
      if (accessToken) {
        try {
          await serverApi("/auth/logout", { method, accessToken });
          revoked = true;
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 401) throw error;
        }
      }
      if (!revoked && refreshToken)
        await serverApi("/auth/logout-refresh", {
          method,
          body: JSON.stringify({ refreshToken }),
        });
      return clearSession(empty());
    }
    if (!permitted[method]?.some((pattern) => pattern.test(route)))
      throw new ApiError(404, "Not found.");
    if (!accessToken) throw unauthorized();
    const body =
      ["POST", "PUT", "PATCH"].includes(method) &&
      request.headers.get("content-type")
        ? JSON.stringify(await readJsonBody(request))
        : undefined;
    // Longer timeout only for AI; do not retry non-idempotent requests on network errors.
    const result = await serverApi<unknown>(
      "/" + route + request.nextUrl.search,
      {
        method,
        accessToken,
        body,
        signal:
          route === "ai-planner/draft" ? AbortSignal.timeout(25000) : undefined,
      },
    );
    const response =
      result === undefined
        ? empty()
        : json(
            result,
            method === "POST" && route !== "ai-planner/draft" ? 201 : 200,
          );
    return route === "auth/logout-all" ? clearSession(response) : response;
  } catch (error) {
    const response = handleRouteError(error);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
}
export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
