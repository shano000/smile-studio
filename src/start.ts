import { createStart, createMiddleware, createCsrfMiddleware } from "@tanstack/react-start";

// Reject cross-site form/API posts (bookings, checkout, owner actions).
// Stripe's webhook is server-to-server and is verified by its signature instead.
const csrfMiddleware = createCsrfMiddleware({
  filter: ({ request }) =>
    request.method !== "GET" &&
    request.method !== "HEAD" &&
    !new URL(request.url).pathname.startsWith("/api/stripe-webhook"),
});

import { renderErrorPage } from "./lib/error-page";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

export const startInstance = createStart(() => ({
  requestMiddleware: [errorMiddleware, csrfMiddleware],
}));
