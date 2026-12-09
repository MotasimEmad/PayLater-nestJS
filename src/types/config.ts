/**
 * Configuration for {@link PayLaterClient}.
 * Never hardcode credentials — load from env or a secret store.
 */
export interface PayLaterClientConfig {
  /** OAuth client_id issued to the merchant. */
  clientId: string;
  /** OAuth client_secret issued to the merchant. */
  clientSecret: string;
  /** Default outlet_id for web-checkout requests. */
  outletId: number;
  /**
   * API host. Defaults to UAT:
   * `https://connect.uat.paylaterapp.com`.
   * Pass production only when going live:
   * `https://connect.paylaterapp.com`.
   */
  baseUrl?: string;
  /** Outbound request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /**
   * Refresh the cached token this many ms before expires_in
   * (default 30000).
   */
  tokenExpirySkewMs?: number;
  /**
   * Optional fetch implementation (defaults to global fetch).
   * Useful for tests and custom HTTP stacks.
   */
  fetch?: typeof fetch;
}

/** Normalized internal config after defaults are applied. */
export interface ResolvedPayLaterConfig {
  clientId: string;
  clientSecret: string;
  outletId: number;
  baseUrl: string;
  timeoutMs: number;
  tokenExpirySkewMs: number;
  fetch: typeof fetch;
}
