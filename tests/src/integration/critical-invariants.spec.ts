import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "../support/api-fixture.js";
import { registerCustomer } from "../support/api.js";
import { assertPersistedCapacity, createRoomFixture, removeRoomFixture, type RoomFixture } from "../support/inventory-fixture.js";
import { idempotencyCommitFaultHits, installIdempotencyCommitFault, removeIdempotencyCommitFault } from "../support/transaction-faults.js";
import { createVersionedApiContext } from "../support/versioned-api-context.js";

async function createHold(api: APIRequestContext, fixture: RoomFixture, key: string, extra: Record<string, unknown> = {}) {
  return api.post("/bookings/holds", {
    headers: { "Idempotency-Key": key },
    data: {
      roomTypeId: fixture.roomTypeId,
      checkIn: fixture.checkIn,
      checkOut: fixture.checkOut,
      rooms: 1,
      guests: 1,
      ...extra
    }
  });
}

async function pay(api: APIRequestContext, bookingId: string, key: string, extra: Record<string, unknown> = {}) {
  return api.post(`/bookings/${bookingId}/pay`, {
    headers: { "Idempotency-Key": key },
    data: { outcome: "SUCCESS", ...extra }
  });
}

async function cancel(api: APIRequestContext, bookingId: string, key: string) {
  return api.post(`/bookings/${bookingId}/cancel`, {
    headers: { "Idempotency-Key": key },
    data: { reason: "Automated test" }
  });
}

async function createCustomer(api: APIRequestContext): Promise<string> {
  const registration = await registerCustomer(api);
  expect(registration.response.status()).toBe(201);
  return registration.email.toLowerCase();
}

test("B-06 client-supplied price is rejected and cannot create or price a hold", async ({ api, prisma }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 2);
    const response = await createHold(api, fixture, "b06-tampered-price", { totalPaise: 1, nightlyRatePaise: 1 });
    expect(response.status()).toBe(400);
    expect((await response.json()).error.code).toBe("VALIDATION_ERROR");
    expect(await prisma.booking.count({ where: { roomTypeId: fixture.roomTypeId } })).toBe(0);
    await assertPersistedCapacity(prisma, fixture, 0);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("B-16 injected failure at idempotency commit rolls back the created hold and inventory", async ({ api, prisma }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  const idempotencyKey = "b16-post-booking-fault";
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 3);
    await installIdempotencyCommitFault(prisma, idempotencyKey);
    const response = await createHold(api, fixture, idempotencyKey);
    expect(response.status()).toBe(500);
    expect((await response.json()).error).toMatchObject({ code: "INTERNAL_ERROR", message: "The request could not be completed." });
    expect(await idempotencyCommitFaultHits(prisma)).toBe(1n);
    expect(await prisma.booking.count({ where: { roomTypeId: fixture.roomTypeId } })).toBe(0);
    expect(await prisma.idempotencyRecord.count({ where: { key: idempotencyKey } })).toBe(0);
    await assertPersistedCapacity(prisma, fixture, 0);
  } finally {
    await removeIdempotencyCommitFault(prisma);
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("P-05 repeated same success payment replays an identical result without another sale", async ({ api, prisma }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 2);
    const held = await createHold(api, fixture, "p05-hold-key");
    expect(held.status()).toBe(201);
    const booking = (await held.json()).booking;
    const first = await pay(api, booking.id, "p05-same-success-key");
    const repeated = await pay(api, booking.id, "p05-same-success-key");
    expect(first.status()).toBe(200);
    expect(repeated.status()).toBe(200);
    expect(await repeated.json()).toEqual(await first.json());
    expect(await prisma.booking.count({ where: { id: booking.id, status: "CONFIRMED" } })).toBe(1);
    expect(await prisma.mockPayment.count({ where: { bookingId: booking.id, kind: "PAYMENT", status: "SUCCEEDED" } })).toBe(1);
    await assertPersistedCapacity(prisma, fixture, 0, 1);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("P-11 payment amount mismatch is rejected without confirmation", async ({ api, prisma }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 2);
    const held = await createHold(api, fixture, "p11-hold-key");
    expect(held.status()).toBe(201);
    const booking = (await held.json()).booking;
    const mismatch = await pay(api, booking.id, "p11-mismatch-key", { amountPaise: 1 });
    expect(mismatch.status()).toBe(400);
    expect((await mismatch.json()).error.code).toBe("VALIDATION_ERROR");
    expect(await prisma.booking.count({ where: { id: booking.id, status: "HELD" } })).toBe(1);
    expect(await prisma.mockPayment.count({ where: { bookingId: booking.id } })).toBe(0);
    expect(await prisma.idempotencyRecord.count({ where: { key: "p11-mismatch-key" } })).toBe(0);
    await assertPersistedCapacity(prisma, fixture, 1);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("C-04 confirmed booking cancellation releases sold inventory once", async ({ api, prisma }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 2);
    const held = await createHold(api, fixture, "c04-hold-key");
    const booking = (await held.json()).booking;
    expect((await pay(api, booking.id, "c04-pay-key")).status()).toBe(200);
    const cancelled = await cancel(api, booking.id, "c04-cancel-key");
    expect(cancelled.status()).toBe(200);
    expect((await cancelled.json()).booking.status).toBe("CANCELLED");
    const repeated = await cancel(api, booking.id, "c04-second-cancel-key");
    expect(repeated.status()).toBe(409);
    expect(await prisma.booking.count({ where: { id: booking.id, status: "CANCELLED" } })).toBe(1);
    expect(await prisma.mockPayment.count({ where: { bookingId: booking.id, kind: "REFUND" } })).toBe(1);
    await assertPersistedCapacity(prisma, fixture, 0);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("C-08 concurrent cancellation requests with distinct keys release inventory once", async ({ api, prisma }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 2);
    const held = await createHold(api, fixture, "c08-hold-key");
    const booking = (await held.json()).booking;
    expect((await pay(api, booking.id, "c08-pay-key")).status()).toBe(200);
    const responses = await Promise.all([
      cancel(api, booking.id, "c08-cancel-a"),
      cancel(api, booking.id, "c08-cancel-b")
    ]);
    expect(responses.map((response) => response.status()).sort()).toEqual([200, 409]);
    expect(await prisma.booking.count({ where: { id: booking.id, status: "CANCELLED" } })).toBe(1);
    expect(await prisma.mockPayment.count({ where: { bookingId: booking.id, kind: "REFUND" } })).toBe(1);
    await assertPersistedCapacity(prisma, fixture, 0);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("C-09 foreign customer cannot cancel another customer's confirmed booking", async ({ api, apiBaseURL, prisma }) => {
  let ownerEmail: string | undefined;
  let foreignEmail: string | undefined;
  let fixture: RoomFixture | undefined;
  const foreign = await createVersionedApiContext(apiBaseURL, { origin: process.env.APP_ORIGIN ?? "http://localhost:3000" });
  try {
    ownerEmail = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 2);
    const held = await createHold(api, fixture, "c09-owner-hold");
    const booking = (await held.json()).booking;
    expect((await pay(api, booking.id, "c09-owner-pay")).status()).toBe(200);
    foreignEmail = await createCustomer(foreign);
    const denied = await cancel(foreign, booking.id, "c09-foreign-cancel");
    expect(denied.status()).toBe(404);
    expect((await denied.json()).error.code).toBe("BOOKING_NOT_FOUND");
    expect(await prisma.booking.count({ where: { id: booking.id, status: "CONFIRMED" } })).toBe(1);
    expect(await prisma.mockPayment.count({ where: { bookingId: booking.id, kind: "REFUND" } })).toBe(0);
    await assertPersistedCapacity(prisma, fixture, 0, 1);
  } finally {
    await foreign.dispose();
    if (fixture) await removeRoomFixture(prisma, fixture);
    const emails = [ownerEmail, foreignEmail].filter((email): email is string => Boolean(email));
    if (emails.length) await prisma.user.deleteMany({ where: { normalizedEmail: { in: emails } } });
  }
});
