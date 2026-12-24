import "server-only";
import { ApiError } from "./api-error";
export function assertSameOrigin(request: Request) {
  const expected = process.env.APP_ORIGIN;
  if (!expected) throw new ApiError(503, "Application origin not configured.");
  if (request.headers.get("origin") !== new URL(expected).origin)
    throw new ApiError(403, "Invalid request origin.");
}
export async function readJsonBody(request: Request): Promise<unknown> {
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  )
    throw new ApiError(415, "JSON request required.");
  if (Number(request.headers.get("content-length") ?? 0) > 65536)
    throw new ApiError(413, "Request too large.");
  const text = await request.text();
  if (new TextEncoder().encode(text).length > 65536)
    throw new ApiError(413, "Request too large.");
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, "Invalid JSON body.");
  }
}
