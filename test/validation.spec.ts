import { PayLaterClient } from '../src';
import { createMockFetch, baseClientConfig } from './helpers/mock-fetch';

describe('config validation', () => {
  it('requires clientId and clientSecret', () => {
    expect(
      () =>
        new PayLaterClient({
          clientId: '',
          clientSecret: 'x',
          outletId: 1,
        }),
    ).toThrow(/clientId and clientSecret/);
  });

  it('requires numeric outletId', () => {
    expect(
      () =>
        new PayLaterClient({
          clientId: 'a',
          clientSecret: 'b',
          outletId: Number.NaN,
        }),
    ).toThrow(/outletId/);
  });

  it('requires orderId for status', async () => {
    const { fetchImpl } = createMockFetch([]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));
    await expect(client.getPaymentStatus('')).rejects.toMatchObject({
      code: 'VALIDATION',
    });
  });

  it('requires orderId for refund', async () => {
    const { fetchImpl } = createMockFetch([]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));
    await expect(client.refundPayment({ orderId: '' })).rejects.toMatchObject({
      code: 'VALIDATION',
    });
  });

  it('rejects empty partial refund amount string', async () => {
    const { fetchImpl } = createMockFetch([]);
    const client = new PayLaterClient(baseClientConfig(fetchImpl));
    await expect(
      client.refundPayment({ orderId: 'O-1', amount: '   ' }),
    ).rejects.toMatchObject({ code: 'VALIDATION' });
  });
});
