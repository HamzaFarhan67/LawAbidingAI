import { clearStoredSession } from "@/lib/session-storage";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api"
).replace(/\/$/, "");

const API_ORIGIN = API_BASE.replace(/\/api$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly field?: string | null;
  /** Extra structured fields from the error body, e.g. `blocking_update_ids`. */
  readonly details: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    field?: string | null,
    details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.field = field;
    this.details = details;
  }
}

interface RequestOptions {
  method?: string;
  token?: string | null;
  body?: unknown;
  formData?: FormData;
}

async function toApiError(response: Response): Promise<ApiError> {
  try {
    const payload = (await response.json()) as {
      detail?: {
        code?: string;
        message?: string;
        field?: string | null;
      } & Record<string, unknown>;
    };
    const detail = payload.detail;
    if (detail && typeof detail === "object") {
      const { code, message, field, ...rest } = detail;
      return new ApiError(
        response.status,
        code ?? "http_error",
        message ?? "Request failed.",
        field,
        rest,
      );
    }
  } catch {
    // Fall through to the generic message.
  }
  return new ApiError(response.status, "http_error", `Request failed (${response.status}).`);
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers();
  if (options.token) {
    headers.set("Authorization", `Bearer ${options.token}`);
  }

  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? (body ? "POST" : "GET"),
      headers,
      body,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      0,
      "network_error",
      "Cannot reach the API. Is the backend running on port 8000?",
    );
  }

  if (!response.ok) {
    if (response.status === 401 && options.token) {
      clearStoredSession();
    }
    throw await toApiError(response);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function fetchMediaBlob(
  contentUrl: string,
  token: string,
): Promise<Blob> {
  const url = contentUrl.startsWith("http") ? contentUrl : `${API_ORIGIN}${contentUrl}`;
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "network_error", "Cannot reach the media endpoint.");
  }
  if (!response.ok) {
    if (response.status === 401) {
      clearStoredSession();
    }
    throw await toApiError(response);
  }
  return response.blob();
}
