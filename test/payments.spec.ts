import {
  PayLaterClient,
  PAYLATER_PRODUCTION_BASE_URL,
  PaymentStatusCode,
} from '../src';
import {
  TOKEN_OK,
  baseClientConfig,
  createMockFetch,
} from './helpers/mock-fetch';

const LINK_INPUT = {
  amount: 350,
  orderId: 'O-3445',
  successRedirectUrl: 'https://example.com/success',
  failRedirectUrl: 'https://example.com/fail',
  expiryDuration: 10,
};

describe('PayLaterClient payments', () => {
  it('creates a payment link with documented fields', async () => {
    const { fetchImpl, calls } = createMockFetch([
      { body: TOKEN_OK },
      {
        body: {
          paymentLinkUrl:
            'https://payments.uat.paylaterapp.com/paylink/uuid?token=xyz&channel=web',
        },
      },
    ]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));

    const result = await client.createPaymentLink(LINK_INPUT);

    expect(result.paymentLinkUrl).toContain('paylink');
    expect(result.orderId).toBe('O-3445');
    expect(result.currency).toBe('QAR');
    expect(result.outletId).toBe(1000000061);

    expect(calls).toHaveLength(2);
    expect(calls[1].url).toBe(
      'https://connect.uat.paylaterapp.com/api/paylater/merchant-portal/v2/web-checkout',
    );
    expect(calls[1].method).toBe('POST');
    expect(calls[1].headers?.authorization).toBe('Bearer test-access-token');

    const body = JSON.parse(String(calls[1].body));
    expect(body).toEqual({
      outlet_id: 1000000061,
      currency: 'QAR',
      amount: 350,
      order_id: 'O-3445',
      success_redirect_url: 'https://example.com/success',
      fail_redirect_url: 'https://example.com/fail',
      expiry_duration: 10,
    });
  });

  it('rejects amount outside 300–25000', async () => {
    const { fetchImpl, calls } = createMockFetch([]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));

    await expect(
      client.createPaymentLink({ ...LINK_INPUT, amount: 100 }),
    ).rejects.toMatchObject({
      code: 'VALIDATION',
      message: expect.stringContaining('amount'),
    });
    expect(calls).toHaveLength(0);
  });

  it('rejects expiryDuration outside 1–1440', async () => {
    const { fetchImpl } = createMockFetch([]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));

    await expect(
      client.createPaymentLink({ ...LINK_INPUT, expiryDuration: 0 }),
    ).rejects.toMatchObject({ code: 'VALIDATION' });

    await expect(
      client.createPaymentLink({ ...LINK_INPUT, expiryDuration: 1441 }),
    ).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('gets payment status by order_id', async () => {
    const { fetchImpl, calls } = createMockFetch([
      { body: TOKEN_OK },
      {
        body: {
          payLaterOrderId: 'PL1744792493935483',
          message: 'success',
          merchantReference: 'O-3445',
          status: PaymentStatusCode.Success,
        },
      },
    ]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));

    const status = await client.getPaymentStatus('O-3445');

    expect(status.status).toBe(2);
    expect(status.message).toBe('success');
    expect(status.payLaterOrderId).toBe('PL1744792493935483');
    expect(status.merchantReference).toBe('O-3445');
    expect(calls[1].url).toBe(
      'https://connect.uat.paylaterapp.com/api/paylater/merchant-portal/v2/web-checkout/status?order_id=O-3445',
    );
    expect(calls[1].method).toBe('GET');
  });

  it('reuses cached token across payment calls', async () => {
    const { fetchImpl, calls } = createMockFetch([
      { body: TOKEN_OK },
      {
        body: {
          paymentLinkUrl: 'https://payments.uat.paylaterapp.com/paylink/a',
        },
      },
      {
        body: { message: 'pending', status: 1 },
      },
    ]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));

    await client.createPaymentLink(LINK_INPUT);
    await client.getPaymentStatus('O-3445');

    expect(calls).toHaveLength(3);
    expect(calls[0].url).toContain('/token');
    expect(calls[1].url).toContain('/web-checkout');
    expect(calls[2].url).toContain('/status');
  });

  it('uses production baseUrl only when provided', async () => {
    const { fetchImpl, calls } = createMockFetch([{ body: TOKEN_OK }]);
    const client = new PayLaterClient({
      ...baseClientConfig(fetchImpl),
      baseUrl: PAYLATER_PRODUCTION_BASE_URL,
    });

    expect(client.baseUrl).toBe(PAYLATER_PRODUCTION_BASE_URL);
    await client.authenticate();
    expect(calls[0].url.startsWith(PAYLATER_PRODUCTION_BASE_URL)).toBe(true);
  });

  it('maps duplicate order errors from PayLater', async () => {
    const { fetchImpl } = createMockFetch([
      { body: TOKEN_OK },
      { status: 400, body: { error: 'Order ID must be unique' } },
    ]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));

    await expect(client.createPaymentLink(LINK_INPUT)).rejects.toMatchObject({
      code: 'HTTP',
      paylaterError: 'Order ID must be unique',
    });
  });

  it('requests a full refund with order_id only', async () => {
    const { fetchImpl, calls } = createMockFetch([
      { body: TOKEN_OK },
      {
        body: {
          message: 'Refund request accepted for reference Id: O-3445',
        },
      },
    ]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));

    const result = await client.refundPayment({ orderId: 'O-3445' });

    expect(result.refundType).toBe('full');
    expect(result.amount).toBeUndefined();
    expect(result.message).toContain('Refund request accepted');
    expect(result.orderId).toBe('O-3445');

    expect(calls[1].url).toBe(
      'https://connect.uat.paylaterapp.com/api/paylater/merchant-portal/v2/web-checkout/refund',
    );
    expect(calls[1].method).toBe('POST');
    expect(calls[1].headers?.authorization).toBe('Bearer test-access-token');
    expect(JSON.parse(String(calls[1].body))).toEqual({ order_id: 'O-3445' });
  });

  it('requests a partial refund with order_id and amount string', async () => {
    const { fetchImpl, calls } = createMockFetch([
      { body: TOKEN_OK },
      {
        body: {
          message: 'Partial Refund request accepted for reference Id: O-3445',
        },
      },
    ]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));

    const result = await client.refundPayment({
      orderId: 'O-3445',
      amount: '120.00',
    });

    expect(result.refundType).toBe('partial');
    expect(result.amount).toBe('120.00');
    expect(JSON.parse(String(calls[1].body))).toEqual({
      order_id: 'O-3445',
      amount: '120.00',
    });
  });

  it('rejects invalid partial refund amount before calling PayLater', async () => {
    const { fetchImpl, calls } = createMockFetch([]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));

    await expect(
      client.refundPayment({ orderId: 'O-3445', amount: 'abc' }),
    ).rejects.toMatchObject({
      code: 'VALIDATION',
      message: expect.stringContaining('decimal string'),
    });
    expect(calls).toHaveLength(0);
  });

  it('maps documented refund errors from PayLater', async () => {
    const { fetchImpl } = createMockFetch([
      { body: TOKEN_OK },
      {
        status: 400,
        body: {
          error: 'Refund Error',
          message:
            'Transaction happened less than 10 minutes ago. Please try again later.',
        },
      },
    ]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));

    await expect(
      client.refundPayment({ orderId: 'O-3445' }),
    ).rejects.toMatchObject({
      code: 'HTTP',
      statusCode: 400,
      paylaterError: 'Refund Error',
      message: expect.stringContaining('10 minutes'),
      detail: expect.stringContaining('10 minutes'),
    });
  });
});
