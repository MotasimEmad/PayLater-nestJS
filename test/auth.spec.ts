import { PayLaterClient } from '../src';
import { PayLaterError } from '../src/errors/paylater-error';
import {
  TOKEN_OK,
  baseClientConfig,
  createMockFetch,
} from './helpers/mock-fetch';

describe('PayLaterClient auth', () => {
  it('authenticates with client_credentials and returns sanitized result', async () => {
    const { fetchImpl, calls } = createMockFetch([{ body: TOKEN_OK }]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));

    const result = await client.authenticate();

    expect(result.success).toBe(true);
    expect(result.cached).toBe(false);
    expect(result.tokenType).toBe('Bearer');
    expect(result.expiresIn).toBe(300);
    expect(result.scope).toBe('profile email');
    expect(result).not.toHaveProperty('accessToken');
    expect(result).not.toHaveProperty('access_token');

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(
      'https://connect.uat.paylaterapp.com/auth/realms/api/protocol/openid-connect/token',
    );
    expect(calls[0].method).toBe('POST');
    expect(calls[0].headers?.['content-type']).toBe(
      'application/x-www-form-urlencoded',
    );

    const body = String(calls[0].body);
    expect(body).toContain('grant_type=client_credentials');
    expect(body).toContain('client_id=test-client');
    expect(body).toContain('client_secret=test-secret');
  });

  it('caches the token and reuses it on second authenticate', async () => {
    const { fetchImpl, calls } = createMockFetch([{ body: TOKEN_OK }]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));

    const first = await client.authenticate();
    const second = await client.authenticate();

    expect(first.cached).toBe(false);
    expect(second.cached).toBe(true);
    expect(calls).toHaveLength(1);
  });

  it('getAccessToken returns the bearer token string', async () => {
    const { fetchImpl } = createMockFetch([{ body: TOKEN_OK }]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));

    await expect(client.getAccessToken()).resolves.toBe('test-access-token');
  });

  it('refreshes when cache is cleared', async () => {
    const { fetchImpl, calls } = createMockFetch([
      { body: TOKEN_OK },
      { body: { ...TOKEN_OK, access_token: 'token-2' } },
    ]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));

    await client.getAccessToken();
    client.clearTokenCache();
    await expect(client.getAccessToken()).resolves.toBe('token-2');
    expect(calls).toHaveLength(2);
  });

  it('maps invalid_client to PayLaterError AUTH', async () => {
    const { fetchImpl } = createMockFetch([
      {
        status: 401,
        body: {
          error: 'invalid_client',
          error_description: 'Invalid client or Invalid client credentials',
        },
      },
    ]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));

    await expect(client.authenticate()).rejects.toMatchObject({
      name: 'PayLaterError',
      code: 'AUTH',
      paylaterError: 'invalid_client',
    } satisfies Partial<PayLaterError>);
  });

  it('defaults baseUrl to UAT when omitted', async () => {
    const { fetchImpl, calls } = createMockFetch([{ body: TOKEN_OK }]);
    const client = new PayLaterClient({
      clientId: 'test-client',
      clientSecret: 'test-secret',
      outletId: 1,
      fetch: fetchImpl,
    });

    expect(client.baseUrl).toBe('https://connect.uat.paylaterapp.com');
    await client.authenticate();
    expect(calls[0].url.startsWith('https://connect.uat.paylaterapp.com/')).toBe(
      true,
    );
  });
});
