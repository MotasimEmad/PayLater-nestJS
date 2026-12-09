import { PayLaterError } from '../errors/paylater-error';

export interface HttpRequestOptions {
  method: 'GET' | 'POST';
  url: string;
  headers?: Record<string, string>;
  body?: string | URLSearchParams;
  timeoutMs: number;
  fetchImpl: typeof fetch;
}

export interface HttpResponse {
  status: number;
  ok: boolean;
  text: string;
}

/**
 * Thin fetch wrapper with timeout. Does not log request/response bodies
 * (callers must never log secrets or bearer tokens).
 */
export async function request(
  options: HttpRequestOptions,
): Promise<HttpResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options.timeoutMs,
  );

  try {
    const response = await options.fetchImpl(options.url, {
      method: options.method,
      headers: options.headers,
      body: options.body,
      signal: controller.signal,
    });

    const text = await response.text();
    return {
      status: response.status,
      ok: response.ok,
      text,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new PayLaterError({
        code: 'TIMEOUT',
        message: `PayLater request timed out after ${options.timeoutMs}ms`,
      });
    }
    const message = err instanceof Error ? err.message : 'Unknown network error';
    throw new PayLaterError({
      code: 'NETWORK',
      message: `Unable to reach PayLater: ${message}`,
      cause: err,
    });
  } finally {
    clearTimeout(timeout);
  }
}

export function parseJsonBody<T>(text: string): T | null {
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}
