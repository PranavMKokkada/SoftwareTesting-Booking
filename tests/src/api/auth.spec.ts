import { expect } from "@playwright/test";
import { test } from "../support/api-fixture.js";
import { customerPassword, loginCustomer, registerCustomer, uniqueEmail } from "../support/api.js";
import { createVersionedApiContext } from "../support/versioned-api-context.js";

test("A-01 registration normalizes email and does not expose password", async ({ api }) => {
  const mixedCaseEmail = uniqueEmail("Pranav").replace("@example.test", "@Example.Test");
  const { response } = await registerCustomer(api, { email: mixedCaseEmail });
  expect(response.status()).toBe(201);
  const body = await response.json();
  expect(body.user.email).toBe(mixedCaseEmail.toLowerCase());
  expect(JSON.stringify(body)).not.toContain(customerPassword);
  const cookie = response.headers()["set-cookie"] ?? "";
  expect(cookie).toContain("HttpOnly");
  expect(cookie).toContain("SameSite=Lax");
});

test("A-02 duplicate email differing only by case is rejected", async ({ api }) => {
  const email = uniqueEmail();
  expect((await registerCustomer(api, { email })).response.status()).toBe(201);
  const duplicate = await registerCustomer(api, { email: email.toUpperCase() });
  expect(duplicate.response.status()).toBe(409);
});

test("A-03 invalid email and missing name return field errors", async ({ api }) => {
  const response = await api.post("/auth/register", {
    data: { name: "", email: "invalid", password: customerPassword }
  });
  expect(response.status()).toBe(400);
  const body = await response.json();
  expect(body.error).toMatchObject({ code: expect.any(String), requestId: expect.any(String) });
  expect(body.error.fieldErrors).toBeTruthy();
});

test("A-04 password below policy minimum creates no session", async ({ api }) => {
  const email = uniqueEmail();
  const { response } = await registerCustomer(api, { email, password: "short" });
  expect(response.status()).toBe(400);
  expect(response.headers()["set-cookie"] ?? "").not.toContain("HttpOnly");
});

test("A-05 valid credentials create a session and A-06 invalid credentials stay generic", async ({ api }) => {
  const { email, password, response: registered } = await registerCustomer(api);
  expect(registered.status()).toBe(201);
  const login = await loginCustomer(api, email, password);
  expect(login.status()).toBe(200);
  expect((await login.json()).user.email).toBe(email);
  const invalid = await loginCustomer(api, email, "WrongPassword123!");
  expect(invalid.status()).toBe(401);
  const errorBody = await invalid.json();
  const unknownUser = await loginCustomer(api, uniqueEmail("unknown"), "WrongPassword123!");
  expect(unknownUser.status()).toBe(401);
  expect((await unknownUser.json()).error.message).toBe(errorBody.error.message);
});

test("A-12 unauthenticated customer routes reject access", async ({ api }) => {
  const [me, bookings, hold] = await Promise.all([
    api.get("/auth/me"),
    api.get("/bookings"),
    api.post("/bookings/holds", {
      headers: { "Idempotency-Key": `anon-${uniqueEmail()}` },
      data: { roomTypeId: "not-a-room", checkIn: "2026-12-04", checkOut: "2026-12-05", rooms: 1, guests: 1 }
    })
  ]);
  expect(me.status()).toBe(401);
  expect(bookings.status()).toBe(401);
  expect(hold.status()).toBe(401);
});

test("A-13 customer cannot access administrator data", async ({ api }) => {
  const { response: registered } = await registerCustomer(api);
  expect(registered.status()).toBe(201);
  const response = await api.get("/admin/hotels");
  expect(response.status()).toBe(403);
});

test("A-08 logout revokes the original session cookie", async ({ api, apiBaseURL }) => {
  const { response: registered } = await registerCustomer(api);
  expect(registered.status()).toBe(201);
  const cookiePair = registered.headers()["set-cookie"]?.split(";")[0];
  expect(cookiePair).toBeTruthy();
  expect((await api.post("/auth/logout")).status()).toBe(200);

  const replay = await createVersionedApiContext(apiBaseURL, {
    origin: process.env.APP_ORIGIN ?? "http://localhost:3000",
    cookie: cookiePair!
  });
  try {
    expect((await replay.get("/auth/me")).status()).toBe(401);
  } finally {
    await replay.dispose();
  }
});

test("A-14 login rotates an existing session token and rejects replay of the old cookie", async ({ api, apiBaseURL }) => {
  const { email, password, response: registered } = await registerCustomer(api);
  expect(registered.status()).toBe(201);
  const before = registered.headers()["set-cookie"]?.split(";")[0];
  const login = await loginCustomer(api, email, password);
  expect(login.status()).toBe(200);
  const after = login.headers()["set-cookie"]?.split(";")[0];
  expect(before).toBeTruthy();
  expect(after).toBeTruthy();
  expect(after).not.toBe(before);

  const replay = await createVersionedApiContext(apiBaseURL, {
    origin: process.env.APP_ORIGIN ?? "http://localhost:3000",
    cookie: before!
  });
  try {
    expect((await replay.get("/auth/me")).status()).toBe(401);
  } finally {
    await replay.dispose();
  }
});
