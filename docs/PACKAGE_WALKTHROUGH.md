# @motasimemad/paylater-sdk — Package Walkthrough

Learning-quality guide to the TypeScript library at `E:\paylater-sdk`. This is a **pure Node/TypeScript package**, not a Nest app. Merchants install it and call a small API instead of re-implementing OAuth, payment-link, status, and refunds.

Official API reference: [https://docs.paylaterapp.com/](https://docs.paylaterapp.com/)

---

## What this package covers

| Capability | Official endpoint |
| --- | --- |
| Authenticate | `POST /auth/realms/api/protocol/openid-connect/token` |
| Create payment link | `POST /api/paylater/merchant-portal/v2/web-checkout` |
| Check payment status | `GET /api/paylater/merchant-portal/v2/web-checkout/status?order_id=` |
| Full / partial refund | `POST /api/paylater/merchant-portal/v2/web-checkout/refund` |

**Not included:** webhooks, POS request-to-pay, Magento/Woo plugins.

Default `baseUrl` is UAT: `https://connect.uat.paylaterapp.com`. Production (`https://connect.paylaterapp.com`) is used only when the caller passes it.

---

## Architecture

Layers follow a repository/service style so Nest (or any DI container) can swap pieces later without changing the public facade.

```
PayLaterClient          ← public facade (what apps import)
    │
    ├── TokenService           ← OAuth + in-memory token cache
    ├── PaymentService         ← validation + orchestration
    └── PayLaterApiRepository  ← raw HTTP to PayLater paths
            └── http/request() ← fetch + timeout (injectable fetch)
```

| Layer | Responsibility | Files |
| --- | --- | --- |
| **Client** | Stable public methods | `src/client/paylater-client.ts` |
| **Service** | Business rules (amount/expiry validation, map responses) | `src/payments/payment-service.ts`, `src/auth/token-service.ts` |
| **Repository** | Outbound HTTP only | `src/payments/paylater-api.repository.ts` |
| **Types / errors** | Documented shapes + `PayLaterError` | `src/types/*`, `src/errors/*` |

**Why it matters:** if PayLater changes a path, edit the repository. If validation rules change, edit `validation.ts` / `PaymentService`. Apps keep calling `PayLaterClient`.

---

## Public methods

### `new PayLaterClient(config)`

Required: `clientId`, `clientSecret`, `outletId`.  
Optional: `baseUrl`, `timeoutMs`, `tokenExpirySkewMs`, `fetch` (for tests).

Throws `PayLaterError` (`VALIDATION`) if credentials/outlet are missing.

### `authenticate(): Promise<AuthenticateResult>`

- Uses `grant_type=client_credentials`.
- Caches the token in memory; refreshes ~30s before `expires_in`.
- Returns **sanitized** metadata (`tokenType`, `expiresIn`, `expiresAt`, `cached`, optional `scope`).
- Never returns or logs `access_token`.

### `getAccessToken(): Promise<string>`

Returns the bearer token string for advanced cases. **Never log the return value.**

### `createPaymentLink(input)`

Validates locally, then POSTs documented snake_case fields:

- `amount` must be **300–25000**
- `expiryDuration` must be **1–1440** (minutes)
- `currency` defaults to `QAR`
- `outletId` defaults to config

Returns `{ orderId, amount, currency, paymentLinkUrl, expiryDuration, outletId }`.

### `getPaymentStatus(orderId)`

GETs status by merchant `order_id`. Status codes:

| status | Meaning |
| --- | --- |
| `0` | Customer did not proceed |
| `1` | Pending |
| `2` | Success |
| `3` | Failed |

Exported helper: `PaymentStatusCode`.

### `refundPayment(input)`

POSTs documented snake_case fields to the shared refund endpoint:

- Full: `{ order_id }` (omit `amount` on the SDK input)
- Partial: `{ order_id, amount }` where `amount` is a **string** (e.g. `"120.00"`)

Returns `{ orderId, refundType, amount?, message?, raw }`.

Docs window: not sooner than **10 minutes** after the transaction, not later than **29 days**. A `200` means the request was **accepted** — there is no documented refunded payment status.

### `clearTokenCache()`

Drops the in-memory OAuth cache (useful in tests).

---

## How Nest apps inject / use it

The package has **no Nest dependency**. Wire it as a custom provider:

```ts
import { Injectable, Inject, Module } from '@nestjs/common';
import { PayLaterClient } from '@motasimemad/paylater-sdk';

export const PAYLATER_CLIENT = Symbol('PAYLATER_CLIENT');

@Module({
  providers: [
    {
      provide: PAYLATER_CLIENT,
      useFactory: () =>
        new PayLaterClient({
          clientId: process.env.PAYLATER_CLIENT_ID!,
          clientSecret: process.env.PAYLATER_CLIENT_SECRET!,
          outletId: Number(process.env.PAYLATER_OUTLET_ID),
          // omit baseUrl for UAT; set production URL explicitly for live
        }),
    },
  ],
  exports: [PAYLATER_CLIENT],
})
export class PayLaterSdkModule {}

@Injectable()
export class CheckoutService {
  constructor(
    @Inject(PAYLATER_CLIENT) private readonly paylater: PayLaterClient,
  ) {}

  async startCheckout(orderId: string, amount: number) {
    return this.paylater.createPaymentLink({
      orderId,
      amount,
      successRedirectUrl: 'https://app.example/success',
      failRedirectUrl: 'https://app.example/fail',
      expiryDuration: 30,
    });
  }
}
```

For finer DI, you can also construct `TokenService`, `PayLaterApiRepository`, and `PaymentService` yourself and compose them (all exported). Most apps only need `PayLaterClient`.

---

## Package layout

```
E:\paylater-sdk\
  src/
    index.ts                 # public exports
    client/paylater-client.ts
    auth/token-service.ts
    payments/
      payment-service.ts
      paylater-api.repository.ts
      validation.ts
    http/http-client.ts
    types/
    errors/
    constants.ts
  test/                      # Jest + mocked fetch
  docs/PACKAGE_WALKTHROUGH.md
  dist/                      # tsc output (main/types/exports)
```

---

## Install / develop

**Consumers** install from npm:

```bash
npm install @motasimemad/paylater-sdk
```

Package page: https://www.npmjs.com/package/@motasimemad/paylater-sdk

**Contributors** working in this repo:

```bash
cd E:\paylater-sdk
npm install
npm test
npm run build
```

---

## Security reminders

- Load secrets from env / vault — never hardcode.
- Never log tokens, client secrets, or Authorization headers.
- Prefer webhooks in production later; v1 status polling is intentional.

---

## Related

- Nest playground (not this SDK): `E:\PayLater`
- Official docs home: https://docs.paylaterapp.com/
