import { CURRENCY_QAR } from '../constants';
import { PayLaterError } from '../errors/paylater-error';
import type { TokenService } from '../auth/token-service';
import type { ResolvedPayLaterConfig } from '../types/config';
import type {
  CreatePaymentLinkInput,
  CreatePaymentLinkResult,
  PaymentStatusResult,
} from '../types/payments';
import type { PayLaterApiRepository } from './paylater-api.repository';
import {
  validateCreatePaymentLinkInput,
  validateOrderId,
} from './validation';

/**
 * Business rules for payment link + status.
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
}
