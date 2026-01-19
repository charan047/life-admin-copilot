import type { GetToken } from "@clerk/types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:4000";

type ApiFetchOptions = RequestInit & {
  getToken?: GetToken;
  timeoutMs?: number; // default 15s
};

function joinUrl(base: string, path: string) {
  if (!path.startsWith("/")) path = `/${path}`;
  return `${base}${path}`;
}

/**
 * Low-level fetch: returns Response (useful for .blob(), .text(), etc.)
 */
export async function apiFetch(path: string, opts: ApiFetchOptions = {}) {
  const { getToken, headers, timeoutMs = 15000, signal, ...rest } = opts;

  const token = getToken ? await getToken() : null;

  // If caller passed a signal, respect it.
  // Otherwise enforce our timeout signal.
  const controller = new AbortController();
  const effectiveSignal = signal ?? controller.signal;

  const t = setTimeout(() => {
    // Only abort if we're the one providing the signal
    if (!signal) controller.abort();
  }, timeoutMs);

  try {
    const res = await fetch(joinUrl(API_BASE, path), {
      ...rest,
      signal: effectiveSignal,
      headers: {
        ...(headers ?? {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    return res;
  } finally {
    clearTimeout(t);
  }
}

/**
 * High-level JSON fetch:
 * - throws on non-2xx
 * - returns typed JSON
 */
export async function apiJson<T>(
  path: string,
  opts: ApiFetchOptions = {},
): Promise<T> {
  const hasBody = opts.body != null;

  const res = await apiFetch(path, {
    ...opts,
    headers: {
      ...(hasBody ? { "Content-Type": "application/json" } : {}),
      ...(opts.headers ?? {}),
    },
  });

  if (!res.ok) {
    const message = await safeErrorMessage(res);
    throw new Error(message);
  }

  return (await res.json()) as T;
}

async function safeErrorMessage(res: Response) {
  const contentType = res.headers.get("content-type") ?? "";

  // Prefer JSON error shapes
  if (contentType.includes("application/json")) {
    try {
      const data = (await res.json()) as unknown;
      if (data && typeof data === "object") {
        const anyData = data as Record<string, unknown>;
        const msg =
          (typeof anyData.message === "string" && anyData.message) ||
          (Array.isArray(anyData.message) &&
            anyData.message.every((x) => typeof x === "string") &&
            anyData.message.join(", "));
        if (msg) return msg;
      }
    } catch {
      // ignore parse errors
    }
  }

  // Fallback to text
  try {
    const text = await res.text();
    if (text?.trim()) return text.trim();
  } catch {
    // ignore
  }

  return `Request failed (${res.status})`;
}
