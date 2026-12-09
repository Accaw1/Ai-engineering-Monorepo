import type { ApiValidationIssue } from "@/types/candidate";
import { ApiResponseError } from "../../supplier-api.mjs";
import { staffClient } from "@/services/staff-session";

/** Error thrown by every service call, carrying a user-facing message. */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly issues: ApiValidationIssue[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Thin fetch wrapper: JSON in/out, consistent errors, async/await throughout. */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await staffClient.request(`/talent${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    }) as T;
  } catch (err) {
    if (err instanceof ApiResponseError) {
      const issues: ApiValidationIssue[] = Array.isArray(err.detail) ? err.detail : [];
      throw new ApiError(err.message, err.status, issues);
    }
    throw err;
  }
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof ApiResponseError) return err.message;
  return "Something went wrong. Please try again.";
}

export function isAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}
