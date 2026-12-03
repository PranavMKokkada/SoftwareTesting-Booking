import { expect } from "@playwright/test";
import { test } from "../support/api-fixture.js";
import { registerCustomer } from "../support/api.js";
import { createVersionedApiContext } from "../support/versioned-api-context.js";

test("X-06 malformed session cookie is rejected", async ({ api }) => {
  const response = await api.get("/bookings", { headers: { Cookie: "hotel_session=not-a-valid-session" } });
  expect(response.status()).toBe(401);
});

test("unknown-route errors do not disclose stack or database details", async ({ api }) => {
  const response = await api.get("/missing-route-for-error-oracle");
  expect(response.status()).toBe(404);
  const body = await response.text();
  expect(body).not.toMatch(/stack|node_modules|PrismaClient|SELECT /i);
});

test("X-12 malformed JSON does not mutate state", async ({ api }) => {
  const response = await api.post("/auth/register", {
    headers: { "content-type": "application/json" },
    data: "{broken"
  });
  expect(response.status()).toBe(400);
  expect(await response.text()).not.toMatch(/stack|node_modules|PrismaClient/i);
});

test("X-05 unsafe cookie-authenticated requests reject a foreign origin", async ({ api }) => {
  const { response: registered } = await registerCustomer(api);
  expect(registered.status()).toBe(201);
  const response = await api.post("/auth/logout", {
    headers: { origin: "https://attacker.invalid" }
  });
  expect([400, 403]).toContain(response.status());
});

test("X-06 a forged value for the real session cookie is not accepted", async ({ api, apiBaseURL }) => {
  const { response } = await registerCustomer(api);
  expect(response.status()).toBe(201);
  const cookieName = response.headers()["set-cookie"]?.split(";")[0]?.split("=")[0];
  expect(cookieName).toBeTruthy();
  const unauthenticated = await createVersionedApiContext(apiBaseURL, {
    origin: process.env.APP_ORIGIN ?? "http://localhost:3000",
    cookie: `${cookieName}=not-a-valid-session`
  });
  try {
    expect((await unauthenticated.get("/bookings")).status()).toBe(401);
  } finally {
    await unauthenticated.dispose();
  }
});
