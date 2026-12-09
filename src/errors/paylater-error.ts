export type PayLaterErrorCode =
  | 'VALIDATION'
  | 'AUTH'
  | 'HTTP'
  | 'TIMEOUT'
  | 'NETWORK'
  | 'UNEXPECTED_RESPONSE';

export interface PayLaterErrorOptions {
  code: PayLaterErrorCode;
  message: string;
  statusCode?: number;
  paylaterError?: string;
  detail?: string;
  cause?: unknown;
}

/**
 * Library error type. Safe for logging — never attach tokens or secrets.
 */
export class PayLaterError extends Error {
  readonly code: PayLaterErrorCode;
  readonly statusCode?: number;
  readonly paylaterError?: string;
  readonly detail?: string;

  constructor(options: PayLaterErrorOptions) {
    super(options.message);
    this.name = 'PayLaterError';
    this.code = options.code;
    this.statusCode = options.statusCode;
    this.paylaterError = options.paylaterError;
    this.detail = options.detail;
    if (options.cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = options.cause;
    }
  }
}
