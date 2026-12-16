import { CURRENCY_QAR } from '../constants';
import { PayLaterError } from '../errors/paylater-error';
import type { TokenService } from '../auth/token-service';
import type { ResolvedPayLaterConfig } from '../types/config';
import type {
  CreatePaymentLinkInput,
  CreatePaymentLinkResult,
  PaymentStatusResult,
  RefundPaymentInput,
  RefundPaymentResult,
  RefundType,
} from '../types/payments';
import type { PayLaterApiRepository } from './paylater-api.repository';
import {
  validateCreatePaymentLinkInput,
  validateOrderId,
  validateRefundPaymentInput,
} from './validation';

/**
 * Business rules for payment link + status + refund.
 * Depends on TokenService + PayLaterApiRepository (DI-friendly).
 */
export class PaymentService {
  constructor(
    private readonly config: ResolvedPayLaterConfig,
    private readonly tokens: TokenService,
    private readonly api: PayLaterApiRepository,
  ) {}

  async createPaymentLink(
    input: CreatePaymentLinkInput,
  ): Promise<CreatePaymentLinkResult> {
    validateCreatePaymentLinkInput(input);

    const outletId = input.outletId ?? this.config.outletId;
    if (typeof outletId !== 'number' || Number.isNaN(outletId)) {
      throw new PayLaterError({
        code: 'VALIDATION',
        message: 'outletId is required (config or input)',
      });
    }

    const currency = input.currency ?? CURRENCY_QAR;
    const token = await this.tokens.getAccessToken();

    const response = await this.api.createWebCheckout(token.accessToken, {
      outlet_id: outletId,
      currency,
      amount: input.amount,
      order_id: input.orderId,
      success_redirect_url: input.successRedirectUrl,
      fail_redirect_url: input.failRedirectUrl,
      expiry_duration: input.expiryDuration,
    });

    if (!response.paymentLinkUrl) {
      throw new PayLaterError({
        code: 'UNEXPECTED_RESPONSE',
        message: 'PayLater web-checkout response missing paymentLinkUrl',
        paylaterError: response.error,
      });
    }

    return {
      orderId: input.orderId,
      amount: input.amount,
      currency,
      paymentLinkUrl: response.paymentLinkUrl,
      expiryDuration: input.expiryDuration,
      outletId,
    };
  }

  async getPaymentStatus(orderId: string): Promise<PaymentStatusResult> {
    validateOrderId(orderId);

    const token = await this.tokens.getAccessToken();
    const raw = await this.api.getWebCheckoutStatus(
      token.accessToken,
      orderId,
    );

    return {
      orderId,
      status: raw.status,
      message: raw.message,
      payLaterOrderId: raw.payLaterOrderId,
      merchantReference: raw.merchantReference,
      raw: {
        ...(raw.message !== undefined ? { message: raw.message } : {}),
        ...(raw.status !== undefined ? { status: raw.status } : {}),
        ...(raw.payLaterOrderId !== undefined
          ? { payLaterOrderId: raw.payLaterOrderId }
          : {}),
        ...(raw.merchantReference !== undefined
          ? { merchantReference: raw.merchantReference }
          : {}),
      },
    };
  }

  /**
   * Full refund when `amount` is omitted; partial when `amount` is a string.
   * Official: POST …/v2/web-checkout/refund with { order_id } or { order_id, amount }.
   */
  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentResult> {
    validateRefundPaymentInput(input);

    const orderId = input.orderId.trim();
    const amountRaw = input.amount?.trim();
    const refundType: RefundType = amountRaw ? 'partial' : 'full';

    const token = await this.tokens.getAccessToken();
    const raw = await this.api.refundWebCheckout(token.accessToken, {
      order_id: orderId,
      ...(refundType === 'partial' ? { amount: amountRaw } : {}),
    });

    return {
      orderId,
      refundType,
      ...(refundType === 'partial' ? { amount: amountRaw } : {}),
      message: raw.message,
      raw: {
        ...(raw.message !== undefined ? { message: raw.message } : {}),
        ...(raw.error !== undefined ? { error: raw.error } : {}),
      },
    };
  }
}
