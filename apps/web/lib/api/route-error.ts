import "server-only";

import { NextResponse } from "next/server";

import { ApiError } from "./api-error";

export function handleRouteError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      {
        statusCode: error.status,
        message:
          error.status >= 500
            ? "Service temporarily unavailable."
            : error.message,
      },
      {
        status: error.status,
      },
    );
  }

  return NextResponse.json(
    {
      statusCode: 500,
      message: "An unexpected error occurred.",
    },
    {
      status: 500,
    },
  );
}
