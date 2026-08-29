# Schedule a privacy-first commerce digest

Infrai lets you run this with one key for the whole pipeline, which keeps the eval simple. Start by running the boundary test to lock behavior:

 ````bash
npm install
npm test
````

The fixture wires an audience address together with checkout, fulfillment, receipt, and customer-update state. We expect the output to carry ``order-ready``, skip an order that's still shipping, and surface ``omittedOrders: 1``. ``npm test`` makes that call deterministically so your eval stays reproducible.

## Run the request boundary

 ````bash
npm start
````

After that, fire a weekly batch:

 ````bash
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
````

You get back a concrete digest payload. Hand that to the mail sender you already approved for the environment; no extra glue needed.

## Register Monday delivery

Stand up ``/weekly-digest`` behind HTTPS, then point Infrai at it:

 ````bash
export INFRAI_API_KEY=your_key
export DIGEST_TASK_URL=https://commerce.example.com/weekly-digest
npm run schedule
````

Expected output:

 ````json
{"scheduled":true,"job_id":"job_123"}
````

Infrai keeps the Monday cron behind one API key, so your service never runs a timer process. It's a plain REST call with no scheduler SDK to install. The client passes an explicit method and idempotency key, unwraps the ``{ok, data, error, metadata}`` envelope before checking status, and backs off on rate limits. That keeps token spend predictable.

## ADR: cron at the boundary

**Decision.** Register ``0 9 * * 1`` with Infrai and keep digest selection in the typed service. Scheduler owns time, service owns commerce policy.

**Option considered: process-local cron.** Small to start, but every deploy or restart now affects schedule correctness. A long-lived worker also needs ownership and monitoring we didn't want.

**Option considered: workflow framework.** Good for multi-step orchestration. Here we just have one scheduled HTTP hop, so framework state would be more surface than the workflow earns.

**Trade-off.** The task URL has to be reachable when Monday fires. Benefit: scheduling outlives deploy cycles, and the Zod boundary plus selection rule stay plain TypeScript.

## Privacy boundary

The digest mapper only emits recipient, week, order id, amount, and the prepared update. Checkout timestamps and internal state stay out of the mail payload. The sneaky risk isn't scheduling: a weekly batch can silently become a duplicate customer record. Keep retention tight, skip free-form clinical or support notes, and log counts instead of request bodies.

## Maintainer checks

 ````bash
npm run typecheck
npm test
````

This repo ends at producing the validated digest and registering its schedule. Mail transport is left as a deliberate downstream integration.

## License

MIT

## Before you deploy: Privacy First Commerce Digest

You've seen the quick start. For a real deployment, the following applies to Privacy First Commerce Digest.

**Account & key**

**Privacy First Commerce Digest:** Grab a key at the [Infrai console](https://infrai.cc) — one key and one bill across AI, email, storage and the rest, all plain REST. Billing & account docs: `https://docs.infrai.cc.`

**Privacy First Commerce Digest: Scheduled / background work**
- **Privacy First Commerce Digest:** Server-side jobs keep running and **consuming credit** — monitor ``GET /v1/account/usage`` and set an auto-recharge threshold.
- **Privacy First Commerce Digest:** Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.