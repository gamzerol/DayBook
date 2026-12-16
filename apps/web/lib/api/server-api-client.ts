import "server-only";

import { ApiError } from "./api-error";

type ServerApiOptions = RequestInit & {
  accessToken?: string;
};

function getBaseUrl(): string {
  const baseUrl = process.env.API_BASE_URL;

  if (!baseUrl) {
    throw new Error("API_BASE_URL is not configured.");
  }

  return baseUrl.replace(/\/+$/, "");
}

export async function serverApi<T>(
  endpoint: string,
  options: ServerApiOptions = {},
): Promise<T> {
  const { accessToken, headers: customHeaders, ...requestOptions } = options;

  const headers = new Headers(customHeaders);

  headers.set("Accept", "application/json");

  if (requestOptions.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;

  let response: Response;

  try {
    response = await fetch(`${getBaseUrl()}${path}`, {
      ...requestOptions,
      headers,
      cache: "no-store",
      signal: requestOptions.signal ?? AbortSignal.timeout(10000),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new ApiError(504, "Backend request timed out.");
    }

    throw new ApiError(503, "Unable to connect to the backend.");
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);

    const message = errorBody?.message;

    const errorMessage = Array.isArray(message)
      ? message.join(", ")
      : typeof message === "string"
        ? message
        : "An unexpected error occurred.";

    throw new ApiError(response.status, errorMessage, errorBody);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}
