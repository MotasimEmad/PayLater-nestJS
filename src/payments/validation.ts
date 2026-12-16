import {
  AMOUNT_MAX,
  AMOUNT_MIN,
  EXPIRY_MINUTES_MAX,
  EXPIRY_MINUTES_MIN,
} from '../constants';
import { PayLaterError } from '../errors/paylater-error';
import type {
  CreatePaymentLinkInput,
  RefundPaymentInput,
} from '../types/payments';

/** Docs partial-refund examples use decimal strings such as "120.00". */
const REFUND_AMOUNT_STRING = /^\d+(\.\d{1,2})?$/;

export function validateCreatePaymentLinkInput(
  input: CreatePaymentLinkInput,
): void {
  if (!input.orderId || typeof input.orderId !== 'string') {
    throw new PayLaterError({
      code: 'VALIDATION',
      message: 'orderId is required',
    });
  }

  if (typeof input.amount !== 'number' || Number.isNaN(input.amount)) {
    throw new PayLaterError({
      code: 'VALIDATION',
      message: 'amount must be a number',
    });
  }

  if (input.amount < AMOUNT_MIN || input.amount > AMOUNT_MAX) {
    throw new PayLaterError({
      code: 'VALIDATION',
      message: `amount must be between ${AMOUNT_MIN} and ${AMOUNT_MAX}`,
    });
  }

  if (
    typeof input.expiryDuration !== 'number' ||
    Number.isNaN(input.expiryDuration) ||
    !Number.isInteger(input.expiryDuration)
  ) {
    throw new PayLaterError({
      code: 'VALIDATION',
      message: 'expiryDuration must be an integer (minutes)',
    });
  }

  if (
    input.expiryDuration < EXPIRY_MINUTES_MIN ||
    input.expiryDuration > EXPIRY_MINUTES_MAX
  ) {
    throw new PayLaterError({
      code: 'VALIDATION',
      message: `expiryDuration must be between ${EXPIRY_MINUTES_MIN} and ${EXPIRY_MINUTES_MAX} minutes`,
    });
  }

  if (!input.successRedirectUrl) {
    throw new PayLaterError({
      code: 'VALIDATION',
      message: 'successRedirectUrl is required',
    });
  }

  if (!input.failRedirectUrl) {
    throw new PayLaterError({
      code: 'VALIDATION',
      message: 'failRedirectUrl is required',
    });
  }

  if (input.currency !== undefined && input.currency !== 'QAR') {
    throw new PayLaterError({
      code: 'VALIDATION',
      message: 'currency must be QAR',
    });
  }
}

export function validateOrderId(orderId: string): void {
  if (!orderId || typeof orderId !== 'string' || !orderId.trim()) {
    throw new PayLaterError({
      code: 'VALIDATION',
      message: 'orderId is required',
    });
  }
}

/**
 * Full refund: orderId only.
 * Partial: orderId + amount string (positive, docs shape e.g. "120.00").
 */
export function validateRefundPaymentInput(input: RefundPaymentInput): void {
  validateOrderId(input.orderId);

  if (input.amount === undefined) {
    return;
  }

  if (typeof input.amount !== 'string') {
    throw new PayLaterError({
      code: 'VALIDATION',
      message: 'amount must be a string for partial refunds (e.g. "120.00")',
    });
  }

  const trimmed = input.amount.trim();
  if (!trimmed) {
    throw new PayLaterError({
      code: 'VALIDATION',
      message: 'amount must be a non-empty string for partial refunds',
    });
  }

  if (!REFUND_AMOUNT_STRING.test(trimmed)) {
    throw new PayLaterError({
      code: 'VALIDATION',
      message: 'amount must be a decimal string such as "120.00"',
    });
  }

  const numeric = Number(trimmed);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    throw new PayLaterError({
      code: 'VALIDATION',
      message: 'amount must be a positive number string',
    });
  }
}
