import { afterEach, expect, it, vi } from "vitest";
import { criarCheckoutSession } from "./stripe";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([
  [true, "brl", "month", "licensed", true],
  [true, "brl", "year", "licensed", false],
  [true, "brl", "month", "metered", false],
  [true, "usd", "month", "licensed", false],
  [false, "brl", "month", "licensed", false],
] as const)("Pix mensal por mercado e preço %s %s %s %s", async (br, currency, interval, usage, pix) => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock");
  let body = new URLSearchParams();
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.endsWith("/prices/price_plano")) {
      return Response.json({
        id: "price_plano", active: true, currency, unit_amount: 9700,
        recurring: { interval, interval_count: 1, usage_type: usage },
      });
    }
    body = new URLSearchParams(String(init.body));
    return Response.json({ id: "cs_test" });
  });
  await criarCheckoutSession({
    pixMensalBRL: br, priceId: "price_plano", organizationId: "org_teste",
    customerId: null, email: "teste@example.invalid", trialDias: 7, locale: "pt-BR",
    returnUrl: "https://example.invalid/return", idempotencyKey: "test",
  });
  expect(body.get("payment_method_types[0]")).toBe(pix ? "card" : null);
  expect(body.get("payment_method_types[1]")).toBe(pix ? "pix" : null);
  expect(body.get("payment_method_options[pix][mandate_options][amount]")).toBe(pix ? "9700" : null);
  expect(body.get("payment_method_options[pix][mandate_options][payment_schedule]")).toBe(pix ? "monthly" : null);
  expect(body.get("subscription_data[trial_period_days]")).toBe("7");
});
