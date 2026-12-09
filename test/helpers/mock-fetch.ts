export type MockResponse = {
  status?: number;
  body?: unknown;
  text?: string;
};

/**
 * Sequential mock fetch: each call consumes the next queued response.
 * Captures request metadata for assertions (never log Authorization values in tests).
 */
export function createMockFetch(queue: MockResponse[]) {
  const calls: Array<{
    url: string;
    method?: string;
    headers?: Record<string, string>;
    body?: unknown;
  }> = [];

  const fetchImpl = (async (
    input: Parameters<typeof fetch>[0],
    init?: RequestInit,
  ): Promise<Response> => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : (input as Request).url;

    const headers: Record<string, string> = {};
    if (init?.headers) {
      if (init.headers instanceof Headers) {
        init.headers.forEach((value, key) => {
          headers[key.toLowerCase()] = value;
        });
      } else if (Array.isArray(init.headers)) {
        for (const [key, value] of init.headers) {
          headers[key.toLowerCase()] = value;
        }
      } else {
        for (const [key, value] of Object.entries(init.headers)) {
          headers[key.toLowerCase()] = String(value);
        }
      }
    }

    calls.push({
      url,
      method: init?.method,
      headers,
      body: init?.body,
    });

    const next = queue.shift();
    if (!next) {
      throw new Error(`Unexpected fetch call to ${url}`);
    }

    const status = next.status ?? 200;
    const bodyText =
      next.text ??
      (next.body !== undefined ? JSON.stringify(next.body) : '');

    return new Response(bodyText, {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  return { fetchImpl, calls, queue };
}

export function baseClientConfig(fetchImpl: typeof fetch) {
  return {
    clientId: 'test-client',
    clientSecret: 'test-secret',
    outletId: 1000000061,
    baseUrl: 'https://connect.uat.paylaterapp.com',
    fetch: fetchImpl,
  };
}

export const TOKEN_OK = {
  access_token: 'test-access-token',
  expires_in: 300,
  refresh_expires_in: 1800,
  token_type: 'Bearer',
  scope: 'profile email',
};
