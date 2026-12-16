import {
  WEB_CHECKOUT_PATH,
  WEB_CHECKOUT_REFUND_PATH,
  WEB_CHECKOUT_STATUS_PATH,
} from '../constants';
import { PayLaterError } from '../errors/paylater-error';
import { parseJsonBody, request } from '../http/http-client';
import type { ResolvedPayLaterConfig } from '../types/config';
import type {
  PayLaterCreateCheckoutRequest,
  PayLaterCreateCheckoutResponse,
  PayLaterRefundRequest,
  PayLaterRefundResponse,
  PayLaterStatusResponse,
} from '../types/payments';

/**
 * Outbound PayLater HTTP access for web-checkout create + status + refund.
 * No business validation — callers validate before invoking.
 */
export class PayLaterApiRepository {
  constructor(private readonly config: ResolvedPayLaterConfig) {}

  async createWebCheckout(
    accessToken: string,
    body: PayLaterCreateCheckoutRequest,
  ): Promise<PayLaterCreateCheckoutResponse> {
    const url = `${this.config.baseUrl}${WEB_CHECKOUT_PATH}`;

    const response = await request({
      method: 'POST',
      url,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      timeoutMs: this.config.timeoutMs,
      fetchImpl: this.config.fetch,
    });

    const parsed = parseJsonBody<PayLaterCreateCheckoutResponse>(
      response.text,
    );

    if (!response.ok) {
      this.throwCheckoutHttpError(response.status, parsed);
    }

    if (!parsed) {
      throw new PayLaterError({
        code: 'UNEXPECTED_RESPONSE',
        message: 'PayLater web-checkout response was empty',
      });
    }

    return parsed;
  }

  async getWebCheckoutStatus(
    accessToken: string,
    orderId: string,
  ): Promise<PayLaterStatusResponse> {
    const url = `${this.config.baseUrl}${WEB_CHECKOUT_STATUS_PATH}?order_id=${encodeURIComponent(orderId)}`;

    const response = await request({
      method: 'GET',
      url,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      timeoutMs: this.config.timeoutMs,
      fetchImpl: this.config.fetch,
    });

    const parsed = parseJsonBody<PayLaterStatusResponse>(response.text);

    if (!response.ok) {
      throw new PayLaterError({
        code: 'HTTP',
        statusCode: response.status,
        message: 'PayLater status check failed',
        paylaterError: parsed?.error,
        detail: parsed?.error || `HTTP ${response.status}`,
      });
    }

    if (!parsed) {
      throw new PayLaterError({
        code: 'UNEXPECTED_RESPONSE',
        message: 'PayLater status response was empty',
      });
    }

    return parsed;
  }

  /**
   * Full refund: body `{ order_id }`.
   * Partial: body `{ order_id, amount }` (amount string).
   * Docs: POST …/v2/web-checkout/refund
   */
  async refundWebCheckout(
    accessToken: string,
    body: PayLaterRefundRequest,
  ): Promise<PayLaterRefundResponse> {
    const url = `${this.config.baseUrl}${WEB_CHECKOUT_REFUND_PATH}`;

    const response = await request({
      method: 'POST',
      url,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      timeoutMs: this.config.timeoutMs,
      fetchImpl: this.config.fetch,
    });

    const parsed = parseJsonBody<PayLaterRefundResponse>(response.text);

    if (!response.ok) {
      this.throwRefundHttpError(response.status, parsed);
    }

    if (!parsed) {
      throw new PayLaterError({
        code: 'UNEXPECTED_RESPONSE',
        message: 'PayLater refund response was empty',
      });
    }

    return parsed;
  }

  private throwCheckoutHttpError(
    status: number,
    body: PayLaterCreateCheckoutResponse | null,
  ): never {
    const error = body?.error;

    if (
      status === 400 ||
      (error && /unique/i.test(error)) ||
      (error && /amount/i.test(error))
    ) {
      throw new PayLaterError({
        code: 'HTTP',
        statusCode: status,
        message: 'PayLater rejected the payment link request',
        paylaterError: error,
      });
    }

    if (status === 401 || status === 403) {
      throw new PayLaterError({
        code: 'AUTH',
        statusCode: status,
        message: 'PayLater rejected the bearer token for web-checkout',
        paylaterError: error,
      });
    }

    throw new PayLaterError({
      code: 'HTTP',
      statusCode: status,
      message: 'PayLater web-checkout request failed',
      paylaterError: error,
    });
  }

  /**
   * Map documented refund failures to PayLaterError.
   * Upstream shapes use `error` and often `message` (errors.html).
   */
  private throwRefundHttpError(
    status: number,
    body: PayLaterRefundResponse | null,
  ): never {
    const error = body?.error;
    const detail = body?.message;

    if (status === 401 || status === 403) {
      throw new PayLaterError({
        code: 'AUTH',
        statusCode: status,
        message: 'PayLater rejected the bearer token for refund',
        paylaterError: error,
        detail,
      });
    }

    if (
      status === 400 ||
      status === 404 ||
      (error && /refund/i.test(error)) ||
      (error && /transaction reference/i.test(error)) ||
      (error && /invalid api key/i.test(error))
    ) {
      throw new PayLaterError({
        code: 'HTTP',
        statusCode: status,
        message:
          detail ||
          error ||
          'PayLater rejected the refund request (10 min–29 day window; see docs)',
        paylaterError: error,
        detail:
          detail ||
          'Refunds are allowed from 10 minutes after the transaction through 29 days',
      });
    }

    throw new PayLaterError({
      code: 'HTTP',
      statusCode: status,
      message: 'PayLater refund request failed',
      paylaterError: error,
      detail,
    });
  }
}
