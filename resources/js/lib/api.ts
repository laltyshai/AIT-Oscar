/** Thin wrapper over fetch for the JSON endpoints: sends the CSRF token Laravel sets in a cookie. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function csrfToken(): string {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

function messageFrom(body: unknown, fallback: string): string {
  if (body && typeof body === "object") {
    const b = body as { message?: unknown; errors?: Record<string, string[]> };
    const first = b.errors && Object.values(b.errors).flat()[0];
    if (first) return first;
    if (typeof b.message === "string" && b.message) return b.message;
  }
  return fallback;
}

export async function api<T>(
  method: "GET" | "PUT" | "POST" | "DELETE",
  url: string,
  body?: unknown,
): Promise<T> {
  const response = await fetch(url, {
    method,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      "X-XSRF-TOKEN": csrfToken(),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new ApiError(
      response.status,
      messageFrom(data, `Request failed (${response.status}).`),
    );
  }
  return data as T;
}
