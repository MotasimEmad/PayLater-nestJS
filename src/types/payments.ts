import type { PaymentStatusCodeValue } from '../constants';

/** CamelCase input for createPaymentLink (mapped to official snake_case). */
export interface CreatePaymentLinkInput {
  amount: number;
  orderId: string;
  successRedirectUrl: string;
  failRedirectUrl: string;
  /** Link validity in minutes (1–1440). */
  expiryDuration: number;
  /** Defaults to QAR (only documented currency). */
  currency?: 'QAR';
  /** Overrides config.outletId when set. */
  outletId?: number;
}

/** Official web-checkout request body (documented field names). */
export interface PayLaterCreateCheckoutRequest {
  outlet_id: number;
  currency: 'QAR';
  amount: number;
  order_id: string;
  success_redirect_url: string;
  fail_redirect_url: string;
  expiry_duration: number;
}

/** Official web-checkout success response. */
export interface PayLaterCreateCheckoutResponse {
  paymentLinkUrl?: string;
  error?: string;
}

export interface CreatePaymentLinkResult {
  orderId: string;
  amount: number;
  currency: 'QAR';
  paymentLinkUrl: string;
  expiryDuration: number;
  outletId: number;
}

/** Official status API response shapes (status 0–3). */
export interface PayLaterStatusResponse {
  message?: string;
  status?: number;
  payLaterOrderId?: string;
  merchantReference?: string;
  error?: string;
}

export interface PaymentStatusResult {
  orderId: string;
  status?: PaymentStatusCodeValue | number;
  message?: string;
  payLaterOrderId?: string;
  merchantReference?: string;
  /** Full sanitized payload from PayLater. */
  raw: PayLaterStatusResponse;
}

/** CamelCase input for refundPayment (mapped to official snake_case). */
export interface RefundPaymentInput {
  orderId: string;
  /**
   * Omit for a full refund.
   * For partial, pass a decimal string less than the order total (docs: `"120.00"`).
   */
  amount?: string;
}

/** Official refund request body (documented field names). */
export interface PayLaterRefundRequest {
  order_id: string;
  amount?: string;
}

/** Official refund response (200 = request accepted). */
export interface PayLaterRefundResponse {
  message?: string;
  error?: string;
}

export type RefundType = 'full' | 'partial';

export interface RefundPaymentResult {
  orderId: string;
  refundType: RefundType;
  /** Present for partial refunds (echo of input amount string). */
  amount?: string;
  /** PayLater acceptance message when present. */
  message?: string;
  /** Sanitized upstream payload. */
  raw: PayLaterRefundResponse;
}
