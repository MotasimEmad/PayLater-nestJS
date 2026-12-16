import {
  DEFAULT_TIMEOUT_MS,
  DEFAULT_TOKEN_EXPIRY_SKEW_MS,
  PAYLATER_UAT_BASE_URL,
} from '../constants';
import { PayLaterError } from '../errors/paylater-error';
import { TokenService } from '../auth/token-service';
import { PayLaterApiRepository } from '../payments/paylater-api.repository';
import { PaymentService } from '../payments/payment-service';
import type { PayLaterClientConfig, ResolvedPayLaterConfig } from '../types/config';
import type { AuthenticateResult } from '../types/auth';
import type {
  CreatePaymentLinkInput,
  CreatePaymentLinkResult,
  PaymentStatusResult,
  RefundPaymentInput,
  RefundPaymentResult,
} from '../types/payments';

/**
 * Public facade for PayLater merchant APIs (auth, payment link, status, refund).
 *
 * Usable standalone or via DI (Nest providers, manual factories, etc.).
 * Webhooks are intentionally not included in this version.
 */
export class PayLaterClient {
  private readonly config: ResolvedPayLaterConfig;
  private readonly tokens: TokenService;
  private readonly payments: PaymentService;

  constructor(config: PayLaterClientConfig) {
    this.config = resolveConfig(config);
    this.tokens = new TokenService(this.config);
    const api = new PayLaterApiRepository(this.config);
    this.payments = new PaymentService(this.config, this.tokens, api);
  }

  /** Resolved base URL (no secrets). */
  get baseUrl(): string {
    return this.config.baseUrl;
  }

  /** Default outlet id from config. */
  get outletId(): number {
    return this.config.outletId;
  }

  /**
   * Exchange client credentials for a bearer token (cached).
   * Returns sanitized metadata — never the access token.
   */
  authenticate(): Promise<AuthenticateResult> {
    return this.tokens.authenticate();
  }

  /**
   * Returns a usable access token string (cached, refreshes before expiry).
   * Callers must never log the return value.
   */
  async getAccessToken(): Promise<string> {
    const token = await this.tokens.getAccessToken();
    return token.accessToken;
  }

  /** Create a hosted PayLater checkout link. */
  createPaymentLink(
    input: CreatePaymentLinkInput,
  ): Promise<CreatePaymentLinkResult> {
    return this.payments.createPaymentLink(input);
  }

  /** Poll payment status by merchant order_id. */
  getPaymentStatus(orderId: string): Promise<PaymentStatusResult> {
    return this.payments.getPaymentStatus(orderId);
  }

  /**
   * Request a full or partial refund by merchant order_id.
   * Omit `amount` for full; pass `amount` as a string (e.g. `"120.00"`) for partial.
   * Official: POST …/v2/web-checkout/refund. Auto-auths if needed.
   */
  refundPayment(input: RefundPaymentInput): Promise<RefundPaymentResult> {
    return this.payments.refundPayment(input);
  }

  /** Clears the in-memory OAuth token cache. */
  clearTokenCache(): void {
    this.tokens.clearCache();
  }
}

function resolveConfig(config: PayLaterClientConfig): ResolvedPayLaterConfig {
  if (!config.clientId || !config.clientSecret) {
    throw new PayLaterError({
      code: 'VALIDATION',
      message:
        'clientId and clientSecret are required (load from env/secrets — never hardcode)',
    });
  }

  if (typeof config.outletId !== 'number' || Number.isNaN(config.outletId)) {
    throw new PayLaterError({
      code: 'VALIDATION',
      message: 'outletId must be a number',
    });
  }

  const fetchImpl = config.fetch ?? globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    throw new PayLaterError({
      code: 'VALIDATION',
      message:
        'fetch is not available; pass config.fetch or use Node.js 18+',
    });
  }

  const baseUrl = (config.baseUrl ?? PAYLATER_UAT_BASE_URL).replace(/\/$/, '');

  return {
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    outletId: config.outletId,
    baseUrl,
    timeoutMs: config.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    tokenExpirySkewMs:
      config.tokenExpirySkewMs ?? DEFAULT_TOKEN_EXPIRY_SKEW_MS,
    fetch: fetchImpl.bind(globalThis) as typeof fetch,
  };
}
