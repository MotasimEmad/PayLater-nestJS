import {
  AUTH_TOKEN_PATH,
} from '../constants';
import { PayLaterError } from '../errors/paylater-error';
import { parseJsonBody, request } from '../http/http-client';
import type { ResolvedPayLaterConfig } from '../types/config';
import type {
  AuthenticateResult,
  CachedToken,
  PayLaterAuthErrorBody,
  PayLaterTokenResponse,
} from '../types/auth';

/**
 * OAuth client_credentials token acquisition with in-memory cache.
 * Repository-style: owns token HTTP + cache only.
 */
export class TokenService {
  private cached: CachedToken | null = null;

  constructor(private readonly config: ResolvedPayLaterConfig) {}

  /**
   * Returns a usable access token, reusing cache until shortly before expiry.
   * Never log the returned token.
   */
  async getAccessToken(): Promise<CachedToken> {
    if (this.cached && !this.isExpiringSoon(this.cached)) {
      return this.cached;
    }
    return this.fetchAndCacheToken();
  }

  /**
   * Authenticate and return a sanitized status payload (no access_token).
   */
  async authenticate(): Promise<AuthenticateResult> {
    const hadCache =
      this.cached !== null && !this.isExpiringSoon(this.cached);
    const token = await this.getAccessToken();

    return {
      success: true,
      tokenType: token.tokenType,
      expiresIn: token.expiresIn,
      expiresAt: new Date(token.expiresAt).toISOString(),
      cached: hadCache,
      ...(token.scope ? { scope: token.scope } : {}),
    };
  }

  clearCache(): void {
    this.cached = null;
  }

  /** Test/helper: peek at whether a token is cached (not the value). */
  hasCachedToken(): boolean {
    return this.cached !== null && !this.isExpiringSoon(this.cached);
  }

  private isExpiringSoon(token: CachedToken): boolean {
    return Date.now() >= token.expiresAt - this.config.tokenExpirySkewMs;
  }

  private tokenUrl(): string {
    return `${this.config.baseUrl}${AUTH_TOKEN_PATH}`;
  }

  private async fetchAndCacheToken(): Promise<CachedToken> {
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: this.config.clientId,
      client_secret: this.config.clientSecret,
    });

    const response = await request({
      method: 'POST',
      url: this.tokenUrl(),
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
      timeoutMs: this.config.timeoutMs,
      fetchImpl: this.config.fetch,
    });

    const parsed = parseJsonBody<
      PayLaterTokenResponse | PayLaterAuthErrorBody
    >(response.text);

    if (!response.ok) {
      this.throwAuthHttpError(
        response.status,
        parsed as PayLaterAuthErrorBody | null,
      );
    }

    const tokenBody = parsed as PayLaterTokenResponse | null;
    if (!tokenBody?.access_token || typeof tokenBody.expires_in !== 'number') {
      throw new PayLaterError({
        code: 'UNEXPECTED_RESPONSE',
        message: 'PayLater auth response was missing access_token or expires_in',
      });
    }

    const now = Date.now();
    this.cached = {
      accessToken: tokenBody.access_token,
      tokenType: tokenBody.token_type || 'Bearer',
      expiresIn: tokenBody.expires_in,
      expiresAt: now + tokenBody.expires_in * 1000,
      ...(tokenBody.scope ? { scope: tokenBody.scope } : {}),
      ...(typeof tokenBody.refresh_expires_in === 'number'
        ? { refreshExpiresIn: tokenBody.refresh_expires_in }
        : {}),
    };

    return this.cached;
  }

  private throwAuthHttpError(
    status: number,
    body: PayLaterAuthErrorBody | null,
  ): never {
    const errorCode = body?.error;
    const description = body?.error_description;
    const detail =
      [errorCode, description].filter(Boolean).join(': ') || undefined;

    if (
      status === 401 ||
      errorCode === 'invalid_client' ||
      errorCode === 'unauthorized_client'
    ) {
      throw new PayLaterError({
        code: 'AUTH',
        statusCode: 401,
        message: 'PayLater rejected the client credentials',
        paylaterError: errorCode ?? 'unauthorized_client',
        detail,
      });
    }

    if (errorCode === 'unsupported_grant_type') {
      throw new PayLaterError({
        code: 'AUTH',
        statusCode: 400,
        message: 'PayLater rejected grant_type; must be client_credentials',
        paylaterError: errorCode,
        detail,
      });
    }

    throw new PayLaterError({
      code: 'AUTH',
      statusCode: status,
      message: 'PayLater authentication failed',
      paylaterError: errorCode,
      detail,
    });
  }
}
