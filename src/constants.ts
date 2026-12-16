/** Official UAT (sandbox) base URL from PayLater docs. */
export const PAYLATER_UAT_BASE_URL = 'https://connect.uat.paylaterapp.com';

/** Official production base URL — only used when the caller passes it. */
export const PAYLATER_PRODUCTION_BASE_URL = 'https://connect.paylaterapp.com';

export const AUTH_TOKEN_PATH =
  '/auth/realms/api/protocol/openid-connect/token';

export const WEB_CHECKOUT_PATH =
  '/api/paylater/merchant-portal/v2/web-checkout';

export const WEB_CHECKOUT_STATUS_PATH =
  '/api/paylater/merchant-portal/v2/web-checkout/status';

/** Official full + partial refund path (same endpoint; amount toggles partial). */
export const WEB_CHECKOUT_REFUND_PATH =
  '/api/paylater/merchant-portal/v2/web-checkout/refund';

/** Docs: amount accepted range 300–25,000 QAR. */
export const AMOUNT_MIN = 300;
export const AMOUNT_MAX = 25_000;

/** Docs: expiry_duration range 1–1440 minutes. */
export const EXPIRY_MINUTES_MIN = 1;
export const EXPIRY_MINUTES_MAX = 1440;

/** Docs: currency must be QAR. */
export const CURRENCY_QAR = 'QAR' as const;

/** Refresh token slightly before expires_in. */
export const DEFAULT_TOKEN_EXPIRY_SKEW_MS = 30_000;

/** Default outbound HTTP timeout. */
export const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Official payment status codes from Check Payment Status docs.
 * 0 = customer did not proceed, 1 = pending, 2 = success, 3 = failed.
 */
export const PaymentStatusCode = {
  NotInitiated: 0,
  Pending: 1,
  Success: 2,
  Failed: 3,
} as const;

export type PaymentStatusCodeValue =
  (typeof PaymentStatusCode)[keyof typeof PaymentStatusCode];
