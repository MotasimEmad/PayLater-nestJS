/** Sanitized auth result — never includes access_token. */
export interface AuthenticateResult {
  success: true;
  tokenType: string;
  expiresIn: number;
  /** Absolute expiry as ISO-8601. */
  expiresAt: string;
  /** True when a non-expiring cached token was reused. */
  cached: boolean;
  scope?: string;
}

/** In-memory token cache entry (never log accessToken). */
export interface CachedToken {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  /** Absolute expiry time (epoch ms). */
  expiresAt: number;
  scope?: string;
  refreshExpiresIn?: number;
}

/** Raw OAuth token response fields from PayLater docs. */
export interface PayLaterTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_expires_in?: number;
  refresh_token?: string;
  token_type: string;
  scope?: string;
}

export interface PayLaterAuthErrorBody {
  error?: string;
  error_description?: string;
}
