# Carly Merchant API & Webhooks (`docs/API.md`)

Full OpenAPI 3.0.3 schema: [`docs/openapi.yaml`](openapi.yaml).
Runnable quickstart (< 60 lines): [`examples/merchant-quickstart.mjs`](../examples/merchant-quickstart.mjs).

## Authentication & Capability Tokens

- **Seller token (`X-Carly-Seller-Token`):** Returned once on `POST /api/orders`. Required for `/dispatch`, `/cancel`, `/withdraw`, `/rider-link`.
- **Buyer token (`X-Carly-Buyer-Token`):** Returned once on `POST /api/orders/:id/invoice`. Allows `/cancel-pre-dispatch` and buyer statements.
- **Rider token (`X-Carly-Rider-Token`):** Issued by seller via `POST /api/orders/:id/rider-link`. Permitted ONLY for `GET /api/orders/:id`, `POST /verify-handover`, and `POST /settle`. Rejected with `403` on `/dispatch`, `/cancel`, and `/withdraw`.

## Signed Webhooks (HMAC-SHA256)

State transitions map to four merchant webhook events:
- `ORDER_LOCKED` (`GOODS_HOLD_LOCKED`)
- `DISPATCHED` (`DEPOSIT_SETTLED`)
- `SETTLED` (`GOODS_HOLD_SETTLED`)
- `REFUNDED` (`GOODS_HOLD_CANCELLED` or `GOODS_HOLD_EXPIRED_UNREVEALED`)

### Headers
- `X-Carly-Signature`: `t=<unix_seconds>,v1=<hmac_sha256_hex>` computed over `${t}.${rawJsonBody}`
- `X-Carly-Idempotency-Key`: `<orderId>:<event>:<seq>`
- `X-Carly-Event`: event name

### Verification & Retries
- Verify with `verifyWebhookSignature()` from `packages/escrow-core/webhooks.mjs` (constant-time compare + `±300s` replay window).
- Deliveries retry up to 3 times with linear backoff on HTTP `5xx` / `429` or network failure.

## Server delivery configuration

Set `CARLY_WEBHOOK_URL` and `CARLY_WEBHOOK_SECRET` on the API service. The destination is operator-configured. Public requests cannot set arbitrary webhook targets. This deployment supports one merchant destination. Independent per-merchant registration is not built.

The persisted event log is the delivery outbox. The server polls it and stores an acknowledgement cursor in its data directory. Failed delivery pauses the cursor and retries later, including after restart. Delivery is at least once. The receiver must store `X-Carly-Idempotency-Key` and return success for an already processed ID. A fresh timestamp signature alone does not prevent replay within its acceptance window.

Payload data includes the public event hash, asset, payment hash and deposit state. It excludes delivery codes, preimages and capability tokens. Historical events are delivered when a destination is configured with no existing cursor. Configure a dedicated data directory or retain the cursor to control replay.
