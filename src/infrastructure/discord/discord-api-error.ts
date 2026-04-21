import type { LogContext } from "../../application/ports/logger.port";

export function buildDiscordErrorContext(error: unknown): LogContext {
  const errorCode = getDiscordApiErrorCode(error);
  const errorStatus = getDiscordApiErrorStatus(error);
  const errorName = error instanceof Error ? error.name : undefined;
  const errorMessage = getErrorMessage(error);

  return {
    error: errorMessage,
    ...(errorName ? { errorName } : {}),
    ...(errorCode !== undefined ? { errorCode } : {}),
    ...(errorStatus !== undefined ? { errorStatus } : {})
  };
}

export function isDiscordApiErrorCode(
  error: unknown,
  ...codes: ReadonlyArray<number | string>
): boolean {
  const errorCode = getDiscordApiErrorCode(error);

  return errorCode !== undefined && codes.includes(errorCode);
}

function getDiscordApiErrorCode(
  error: unknown
): number | string | undefined {
  if (
    typeof error !== "object" ||
    error === null ||
    !("code" in error) ||
    (typeof error.code !== "number" && typeof error.code !== "string")
  ) {
    return undefined;
  }

  return error.code;
}

function getDiscordApiErrorStatus(error: unknown): number | undefined {
  if (
    typeof error !== "object" ||
    error === null ||
    !("status" in error) ||
    typeof error.status !== "number"
  ) {
    return undefined;
  }

  return error.status;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return String(error);
}
