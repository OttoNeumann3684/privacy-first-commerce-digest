import assert from "node:assert/strict";
import test from "node:test";
import { buildReceiptDigest, digestRequestSchema } from "../src/receipt_digest.js";

test("includes only fulfilled orders with issued receipts", () => {
  const input = digestRequestSchema.parse({
    audience: { email: "patient-buyer@example.test", weekEnding: "2026-08-23" },
    orders: [
      {
        orderId: "order-ready",
        checkout: { placedAt: "2026-08-17T10:00:00Z", totalCents: 4200 },
        fulfillment: { status: "fulfilled" },
        receipt: { status: "issued" },
        customerUpdate: { summary: "Delivered and receipt issued." }
      },
      {
        orderId: "order-shipping",
        checkout: { placedAt: "2026-08-18T10:00:00Z", totalCents: 1800 },
        fulfillment: { status: "shipped" },
        receipt: { status: "issued" },
        customerUpdate: { summary: "In transit." }
      }
    ]
  });

  assert.deepEqual(buildReceiptDigest(input), {
    recipient: "patient-buyer@example.test",
    weekEnding: "2026-08-23",
    orders: [{ orderId: "order-ready", totalCents: 4200, update: "Delivered and receipt issued." }],
    omittedOrders: 1
  });
});
