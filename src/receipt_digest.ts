import { z } from "zod";

export const digestRequestSchema = z.object({
  audience: z.object({
    email: z.string().email(),
    weekEnding: z.string().date()
  }),
  orders: z.array(z.object({
    orderId: z.string().min(1),
    checkout: z.object({ placedAt: z.string().datetime(), totalCents: z.number().int().nonnegative() }),
    fulfillment: z.object({ status: z.enum(["pending", "shipped", "fulfilled"]) }),
    receipt: z.object({ status: z.enum(["pending", "issued"]) }),
    customerUpdate: z.object({ summary: z.string().min(1).max(160) })
  })).max(500)
});

export type DigestRequest = z.infer<typeof digestRequestSchema>;

export type Digest = {
  recipient: string;
  weekEnding: string;
  orders: Array<{ orderId: string; totalCents: number; update: string }>;
  omittedOrders: number;
};

export function buildReceiptDigest(input: DigestRequest): Digest {
  const orders = input.orders
    .filter((order) => order.fulfillment.status === "fulfilled" && order.receipt.status === "issued")
    .map((order) => ({
      orderId: order.orderId,
      totalCents: order.checkout.totalCents,
      update: order.customerUpdate.summary
    }));

  return {
    recipient: input.audience.email,
    weekEnding: input.audience.weekEnding,
    orders,
    omittedOrders: input.orders.length - orders.length
  };
}
