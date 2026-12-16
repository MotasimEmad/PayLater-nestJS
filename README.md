<p align="center">
  <img src="https://paylaterapp.com/assets/logos/paylater-logo-color.webp" alt="PayLater" width="200" />
</p>

# @motasimemad/paylater-sdk

TypeScript client for **PayLater Qatar** merchant APIs. Authenticate with OAuth client credentials, create hosted payment links, poll payment status, and request full or partial refunds — without wiring HTTP and token caching yourself.

[npm](https://www.npmjs.com/package/@motasimemad/paylater-sdk) · [Official PayLater docs](https://docs.paylaterapp.com/)

Requires **Node.js 18+** (global `fetch`).

---

## Installation

```bash
npm install @motasimemad/paylater-sdk
```

---

## Features

- **Merchant OAuth** (`client_credentials`) with in-memory token cache and refresh-before-expiry
- **Create payment link** — hosted web-checkout URL for the shopper
- **Get payment status** — poll by your merchant `orderId`
- **Refunds** — full or partial via the same official refund endpoint
- Typed inputs/results, validation for amount / expiry / order id / refund amount string
- `PayLaterError` with stable codes for auth, HTTP, timeout, and validation failures
- Usable standalone or via DI (e.g. NestJS providers)

## Not in this version

This SDK covers the merchant web-checkout path only. It does **not** include:

- Webhooks / signed event delivery (poll `getPaymentStatus` instead)
- POS / request-to-pay flows
- Magento, WooCommerce, or other platform plugins
- Shopper login / logout APIs (unrelated to merchant OAuth)

---

## Quickstart

```ts
import {
  PayLaterClient,
  PaymentStatusCode,
  PayLaterError,
} from '@motasimemad/paylater-sdk';

const client = new PayLaterClient({
  clientId: process.env.PAYLATER_CLIENT_ID!,
  clientSecret: process.env.PAYLATER_CLIENT_SECRET!,
  outletId: Number(process.env.PAYLATER_OUTLET_ID),
  // baseUrl omitted → UAT (sandbox)
});

async function checkout() {
  // authenticate() is optional — createPaymentLink / getPaymentStatus / refundPayment
  // obtain and cache a token automatically when needed.
  const link = await client.createPaymentLink({
    amount: 350, // QAR; allowed range 300–25000
    orderId: 'O-3445',
    successRedirectUrl: 'https://merchant.example/success',
    failRedirectUrl: 'https://merchant.example/fail',
    expiryDuration: 10, // minutes; allowed range 1–1440
  });

  // Redirect the shopper to link.paymentLinkUrl

  const status = await client.getPaymentStatus('O-3445');
  if (status.status === PaymentStatusCode.Success) {
    // fulfill order
  }

  // After payment success — wait ≥10 minutes (docs). Omit amount = full refund.
  // const full = await client.refundPayment({ orderId: 'O-3445' });
  // const partial = await client.refundPayment({ orderId: 'O-3445', amount: '120.00' });
}

checkout().catch((err) => {
  if (err instanceof PayLaterError) {
    console.error(err.code, err.message, err.statusCode);
  }
  throw err;
});
```

### Production base URL

UAT is the default. For live traffic, pass the production host explicitly:

```ts
import {
  PayLaterClient,
  PAYLATER_PRODUCTION_BASE_URL,
} from '@motasimemad/paylater-sdk';

const live = new PayLaterClient({
  clientId: process.env.PAYLATER_CLIENT_ID!,
  clientSecret: process.env.PAYLATER_CLIENT_SECRET!,
  outletId: Number(process.env.PAYLATER_OUTLET_ID),
  baseUrl: PAYLATER_PRODUCTION_BASE_URL, // https://connect.paylaterapp.com
});
```

---

## Configuration

Never hardcode credentials. Load them from environment variables or a secret store.

| Option | Required | Default | Notes |
| --- | --- | --- | --- |
| `clientId` | yes | — | OAuth client id from PayLater |
| `clientSecret` | yes | — | OAuth client secret |
| `outletId` | yes | — | Merchant outlet id (number) |
| `baseUrl` | no | `https://connect.uat.paylaterapp.com` | UAT by default. Use production URL only when going live. |
| `timeoutMs` | no | `15000` | Outbound HTTP timeout (ms) |
| `tokenExpirySkewMs` | no | `30000` | Refresh the cached token this many ms before expiry |
| `fetch` | no | `globalThis.fetch` | Override for tests or custom HTTP stacks |

**UAT (sandbox):** omit `baseUrl` (or use `PAYLATER_UAT_BASE_URL`). Credentials come from the [Test environment](https://docs.paylaterapp.com/test-environment.html) docs.

**Production:** set `baseUrl` to `https://connect.paylaterapp.com` (or `PAYLATER_PRODUCTION_BASE_URL`) and use live credentials from the Merchant Dashboard.

Missing `clientId` / `clientSecret`, a non-numeric `outletId`, or a missing `fetch` implementation throws `PayLaterError` with code `VALIDATION`.

---

## Authentication

PayLater merchant APIs require a **bearer access token**. This SDK uses the OAuth 2.0 **`client_credentials`** grant with your merchant `clientId` and `clientSecret`.

### Why a token is needed

`createPaymentLink`, `getPaymentStatus`, and `refundPayment` call PayLater’s merchant-portal endpoints. Those endpoints expect `Authorization: Bearer <access_token>`. The SDK obtains that token for you and attaches it to each request.

### How caching works

- Tokens are stored **in memory** on the `PayLaterClient` instance (not on disk, not in env).
- While a cached token is still valid, it is reused (`authenticate()` reports `cached: true`).
- The SDK refreshes slightly **before** expiry, controlled by `tokenExpirySkewMs` (default 30 seconds).
- Call `clearTokenCache()` to drop the cache immediately (useful in tests or after rotating credentials).
- Process restart clears the cache automatically (it is not shared across processes).

### `authenticate()` is optional

`createPaymentLink`, `getPaymentStatus`, and `refundPayment` call `getAccessToken()` internally, so they **auto-authenticate** when no usable cached token exists. Use `authenticate()` when you want an explicit health check or sanitized metadata (`expiresAt`, `cached`, etc.) without receiving the raw token string.

`authenticate()` never returns the access token — only sanitized metadata.

### Shopper logout is unrelated

Merchant OAuth (`client_credentials`) is separate from any **shopper** session on PayLater’s hosted checkout. Clearing this SDK’s token cache does **not** log a shopper out, and shopper logout does **not** invalidate your merchant client credentials or require you to change how this client works.

Official reference: [Authentication](https://docs.paylaterapp.com/authentication.html).

---

## API reference (`PayLaterClient`)

| Member | Description |
| --- | --- |
| `constructor(config)` | Creates a client. Validates credentials, outlet, and `fetch`. |
| `baseUrl` | Getter — resolved API host (no secrets). |
| `outletId` | Getter — default outlet from config. |
| `authenticate()` | Ensures a token is available; returns sanitized metadata (`success`, `tokenType`, `expiresIn`, `expiresAt`, `cached`, optional `scope`). |
| `getAccessToken()` | Returns the bearer token string (advanced use). **Never log it.** Prefer letting payment methods attach it automatically. |
| `createPaymentLink(input)` | Creates a hosted checkout link (`POST .../v2/web-checkout`). Auto-auths if needed. |
| `getPaymentStatus(orderId)` | Polls status by merchant order id (`GET .../v2/web-checkout/status?order_id=`). Auto-auths if needed. |
| `refundPayment(input)` | Full or partial refund (`POST .../v2/web-checkout/refund`). Omit `amount` for full; pass `amount` string for partial. Auto-auths if needed. |
| `clearTokenCache()` | Clears the in-memory OAuth token. |

### `createPaymentLink` input

| Field | Required | Notes |
| --- | --- | --- |
| `amount` | yes | QAR; must be **300–25000** |
| `orderId` | yes | Your merchant order reference |
| `successRedirectUrl` | yes | Where to send the shopper after success |
| `failRedirectUrl` | yes | Where to send the shopper after failure |
| `expiryDuration` | yes | Link validity in minutes (**1–1440**) |
| `currency` | no | Defaults to `'QAR'` (only documented currency) |
| `outletId` | no | Overrides config `outletId` when set |

**Result:** `{ orderId, amount, currency, paymentLinkUrl, expiryDuration, outletId }`.

### Payment status codes

| `PaymentStatusCode` | Value | Meaning |
| --- | --- | --- |
| `NotInitiated` | `0` | Customer did not proceed |
| `Pending` | `1` | Pending |
| `Success` | `2` | Paid — safe to fulfill |
| `Failed` | `3` | Failed |

Redirect alone is not proof of payment — always confirm with `getPaymentStatus`.

### `refundPayment` input

| Field | Required | Notes |
| --- | --- | --- |
| `orderId` | yes | Your merchant order reference (maps to PayLater `order_id`) |
| `amount` | no | Omit for **full** refund. For **partial**, a decimal **string** less than the order total (docs example: `"120.00"`) |

**Result:** `{ orderId, refundType: 'full' \| 'partial', amount?, message?, raw }`.

Official docs: [Full Refund](https://docs.paylaterapp.com/full-refund.html) · [Partial Refund](https://docs.paylaterapp.com/partial-refund.html).

UAT caveats: refunds are accepted from **10 minutes** after the transaction through **29 days**. A `200` means the refund **request was accepted** (message only) — docs do not define a separate refunded payment status or refund webhook.

```ts
// Full
await client.refundPayment({ orderId: 'O-3445' });

// Partial
await client.refundPayment({ orderId: 'O-3445', amount: '120.00' });
```

---

## NestJS

Register `PayLaterClient` once as a provider and inject it into services:

```ts
import { Module, Injectable, Inject } from '@nestjs/common';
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

  startCheckout(orderId: string, amount: number) {
    return this.paylater.createPaymentLink({
      orderId,
      amount,
      successRedirectUrl: `${process.env.APP_BASE_URL}/payment/success`,
      failRedirectUrl: `${process.env.APP_BASE_URL}/payment/failed`,
      expiryDuration: 30,
    });
  }

  check(orderId: string) {
    return this.paylater.getPaymentStatus(orderId);
  }

  refund(orderId: string, amount?: string) {
    return this.paylater.refundPayment(
      amount ? { orderId, amount } : { orderId },
    );
  }
}
```

See [docs/PACKAGE_WALKTHROUGH.md](./docs/PACKAGE_WALKTHROUGH.md) for architecture and DI notes.

---

## Error handling

API and validation failures throw `PayLaterError` (extends `Error`). It is safe to log — the library does not attach tokens or secrets to the error.

| Property | Purpose |
| --- | --- |
| `code` | `VALIDATION` \| `AUTH` \| `HTTP` \| `TIMEOUT` \| `NETWORK` \| `UNEXPECTED_RESPONSE` |
| `message` | Human-readable summary |
| `statusCode` | HTTP status when applicable |
| `paylaterError` | Upstream error code/string when present |
| `detail` | Extra context (e.g. OAuth error description) |

```ts
import { PayLaterError } from '@motasimemad/paylater-sdk';

try {
  await client.createPaymentLink(/* ... */);
} catch (err) {
  if (err instanceof PayLaterError) {
    console.error(err.code, err.message, err.statusCode);
  }
}
```

---

## Security

- **Never hardcode** `clientId`, `clientSecret`, or production credentials in source.
- Load secrets from environment variables or a secret manager.
- **Never log** access tokens, `clientSecret`, or `Authorization` headers. Prefer `authenticate()` (sanitized) over `getAccessToken()` unless you truly need the raw string.
- Do not commit `.env` files with live credentials.
- Webhooks (signed events) are out of scope for this version — poll status instead.

---

## License

MIT © Motasim Emad — see [LICENSE](./LICENSE).

---

## Official documentation

- [npm package](https://www.npmjs.com/package/@motasimemad/paylater-sdk)
- [PayLater docs home](https://docs.paylaterapp.com/)
- [Authentication](https://docs.paylaterapp.com/authentication.html)
- [Generate Payment Link](https://docs.paylaterapp.com/generate-payment-link.html)
- [Check Payment Status](https://docs.paylaterapp.com/check-payment-status.html)
- [Full Refund](https://docs.paylaterapp.com/full-refund.html)
- [Partial Refund](https://docs.paylaterapp.com/partial-refund.html)
- [Error handling](https://docs.paylaterapp.com/errors.html)
- [Test environment](https://docs.paylaterapp.com/test-environment.html)
