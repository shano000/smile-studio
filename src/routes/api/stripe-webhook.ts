import { createFileRoute } from "@tanstack/react-router";
import { verifyWebhook } from "@/server/payments";
import { markOrderPaid } from "@/server/shop";

// Stripe → POST /api/stripe-webhook (event: checkout.session.completed).
// Marks orders paid even if the customer closes the tab before returning to the site.
export const Route = createFileRoute("/api/stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        const event = await verifyWebhook(raw, request.headers.get("stripe-signature"));
        if (!event) return new Response("Invalid signature", { status: 400 });
        if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
          const s = event.data.object as {
            id: string;
            payment_status?: string;
            amount_total?: number;
            metadata?: Record<string, string>;
            client_reference_id?: string;
          };
          const orderId = s.metadata?.order_id ?? s.client_reference_id;
          if (orderId && s.payment_status === "paid") {
            await markOrderPaid(orderId, (s.amount_total ?? 0) / 100, s.id);
          }
        }
        return new Response("ok");
      },
    },
  },
});
