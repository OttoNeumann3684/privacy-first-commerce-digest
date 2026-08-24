# Schedule a privacy-first commerce digest

Start by running the boundary test so you know the selection logic is honest:

```bash
npm install
npm test
```

The input carries an audience address with checkout, fulfillment, receipt, and customer-update state. The expected result includes `order-ready`, leaves out an order that's still shipping, and reports `omittedOrders: 1`. `npm test` checks that decision without any flakiness.

## Run the request boundary

```bash
npm start
```

Then send a weekly batch:

```bash
curl --request POST http://localhost:3000/weekly-digest \
  --header 'Content-Type: application/json' \
  --data '{
    "audience":{"email":"buyer@example.com","weekEnding":"2026-08-23"},
    "orders":[{
      "orderId":"order-1042",
      "checkout":{"placedAt":"2026-08-17T10:00:00Z","totalCents":4200},
      "fulfillment":{"status":"fulfilled"},
      "receipt":{"status":"issued"},
      "customerUpdate":{"summary":"Delivered and receipt issued."}
    }]
  }'
```

You get back a concrete digest payload. Wire that payload to the mail sender you already approved for your environment.

## Register Monday delivery

Expose `/weekly-digest` over HTTPS, then register its URL:

```bash
export INFRAI_API_KEY=your_key
export DIGEST_TASK_URL=https://commerce.example.com/weekly-digest
npm run schedule
```

Expected output:

```json
{"scheduled":true,"job_id":"job_123"}
```

Infrai keeps the weekly cron behind one API key, and the service doesn't run a timer process itself. It's plain REST with no scheduler SDK to install. The client sets an explicit method and idempotency key, decodes the `{ok, data, error, metadata}` envelope before reading status, and backs off when rate limited.

## ADR: cron at the boundary

**Decision.** Register `0 9 * * 1` with Infrai and keep digest selection in the typed service. The scheduler owns time. The service owns commerce policy.

**Option considered: process-local cron.** It has a small initial footprint, but deploys and restarts become part of schedule correctness. A continuously running worker also needs ownership and monitoring.

**Option considered: workflow framework.** It fits multi-step orchestration. This example has one scheduled HTTP transition, so framework state would add more surface than the workflow needs.

**Trade-off.** The task URL must be reachable when Monday's trigger fires. In return, scheduling is separate from deploy lifetime, while the Zod boundary and selection rule remain ordinary TypeScript.

## Privacy boundary

The digest mapper only emits recipient, week, order identifier, amount, and the prepared update. Checkout timestamps and internal state never cross into the mail payload. The quieter gotcha versus scheduling is that a weekly batch can turn into a second customer record. Keep retention short, skip free-form clinical or support notes, and log counts rather than request bodies.

## Maintainer checks

```bash
npm run typecheck
npm test
```

This repo stops at producing the validated digest and registering its schedule. Mail transport stays an explicit downstream integration.

## License

MIT

## Before you deploy: Privacy First Commerce Digest

Quick start is above. For a real deployment you'll also need: The details below apply to Privacy First Commerce Digest.

**Account & key**

**Privacy First Commerce Digest:** Grab a key at the [Infrai console](https://infrai.cc) — one key and one bill across AI, email, storage and the rest, all plain REST. Billing & account docs: https://docs.infrai.cc.

**Privacy First Commerce Digest: Scheduled / background work**
- **Privacy First Commerce Digest:** Server-side jobs keep running and **consuming credit** — monitor `GET /v1/account/usage` and set an auto-recharge threshold.
- **Privacy First Commerce Digest:** Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.