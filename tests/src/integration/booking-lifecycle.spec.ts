import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "../support/api-fixture.js";
import { registerCustomer, uniqueEmail } from "../support/api.js";
import { assertPersistedCapacity, createRoomFixture, removeRoomFixture, type RoomFixture } from "../support/inventory-fixture.js";
import { bookingFaultHits, installBookingUpdateFault, removeBookingUpdateFault } from "../support/booking-fault.js";
import { installInventoryUpdateFault, inventoryFaultHits, removeInventoryUpdateFault } from "../support/inventory-fault.js";
import { createVersionedApiContext } from "../support/versioned-api-context.js";
import { expireDueHolds } from "../../../apps/api/src/app.js";

async function createHold(api: APIRequestContext, fixture: RoomFixture, key: string, guests = 1) {
  return api.post("/bookings/holds", {
    headers: { "Idempotency-Key": key },
    data: {
      roomTypeId: fixture.roomTypeId,
      checkIn: fixture.checkIn,
      checkOut: fixture.checkOut,
      rooms: 1,
      guests
    }
  });
}

async function pay(api: APIRequestContext, id: string, key: string, outcome: "SUCCESS" | "DECLINE" | "TIMEOUT" = "SUCCESS") {
  return api.post(`/bookings/${id}/pay`, {
    headers: { "Idempotency-Key": key },
    data: { outcome }
  });
}

async function cancel(api: APIRequestContext, id: string, key: string) {
  return api.post(`/bookings/${id}/cancel`, {
    headers: { "Idempotency-Key": key },
    data: { reason: "Automated test" }
  });
}

async function createCustomer(api: APIRequestContext): Promise<string> {
  const registration = await registerCustomer(api);
  expect(registration.response.status()).toBe(201);
  return registration.email.toLowerCase();
}

test("B-01 hold stores the exact three-night quote and reserves every persisted night", async ({ api, prisma }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 3);
    const response = await createHold(api, fixture, "b01-hold-key");
    expect(response.status()).toBe(201);
    const { booking } = await response.json();
    expect(booking).toMatchObject({ status: "HELD", rooms: 1, guests: 1 });
    expect(booking.holdExpiresAt).toBeTruthy();
    expect(booking.quote).toMatchObject({
      currency: "INR",
      nightlyRatesPaise: [320000, 320000, 320000],
      subtotalPaise: 960000,
      discountPaise: 0,
      serviceFeePaise: 48000,
      totalPaise: 1008000
    });
    const persisted = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(persisted?.quoteSnapshot).toMatchObject({ totalPaise: 1008000, subtotalPaise: 960000 });
    expect(await prisma.bookingNight.count({ where: { bookingId: booking.id } })).toBe(3);
    await assertPersistedCapacity(prisma, fixture, 1);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("B-14 and B-15 hold idempotency replays once and rejects a changed payload", async ({ api, prisma }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 1);
    const first = await createHold(api, fixture, "b14-same-key");
    const replay = await createHold(api, fixture, "b14-same-key");
    const changed = await createHold(api, fixture, "b14-same-key", 2);
    expect(first.status()).toBe(201);
    expect(replay.status()).toBe(201);
    expect((await replay.json()).booking.id).toBe((await first.json()).booking.id);
    expect(changed.status()).toBe(409);
    expect(await prisma.booking.count({ where: { roomTypeId: fixture.roomTypeId } })).toBe(1);
    await assertPersistedCapacity(prisma, fixture, 1);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("P-02 decline remains retryable and P-01 success moves held units to sold exactly once", async ({ api, prisma }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 2);
    const holdResponse = await createHold(api, fixture, "p02-hold-key");
    const { booking: held } = await holdResponse.json();
    const decline = await pay(api, held.id, "p02-decline", "DECLINE");
    expect(decline.status()).toBe(402);
    expect((await decline.json()).booking.status).toBe("HELD");
    await assertPersistedCapacity(prisma, fixture, 1);
    const success = await pay(api, held.id, "p01-success");
    expect(success.status()).toBe(200);
    expect((await success.json()).booking.status).toBe("CONFIRMED");
    await assertPersistedCapacity(prisma, fixture, 0, 1);
    expect(await prisma.mockPayment.count({ where: { bookingId: held.id, kind: "PAYMENT", status: "SUCCEEDED" } })).toBe(1);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("P-06 concurrent payment retries with the same key produce one persisted payment", async ({ api, prisma }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 2);
    const holdResponse = await createHold(api, fixture, "p06-hold-key");
    const { booking: held } = await holdResponse.json();
    const outcomes = await Promise.all([
      pay(api, held.id, "p06-same-payment-key"),
      pay(api, held.id, "p06-same-payment-key")
    ]);
    expect(outcomes.map((response) => response.status())).toEqual([200, 200]);
    expect((await outcomes[0]!.json()).booking.id).toBe((await outcomes[1]!.json()).booking.id);
    await assertPersistedCapacity(prisma, fixture, 0, 1);
    expect(await prisma.booking.count({ where: { id: held.id, status: "CONFIRMED" } })).toBe(1);
    expect(await prisma.mockPayment.count({ where: { bookingId: held.id, kind: "PAYMENT" } })).toBe(1);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("P-07 timeout is idempotent, retains the hold, and permits a fresh-key retry", async ({ api, prisma }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 2);
    const holdResponse = await createHold(api, fixture, "p07-hold-key");
    expect(holdResponse.status()).toBe(201);
    const { booking } = await holdResponse.json();

    const timeoutKey = "p07-timeout-key";
    const [timeout, replay] = await Promise.all([
      pay(api, booking.id, timeoutKey, "TIMEOUT"),
      pay(api, booking.id, timeoutKey, "TIMEOUT")
    ]);
    expect(timeout.status()).toBe(504);
    expect(replay.status()).toBe(504);
    expect((await replay.json()).booking.status).toBe("HELD");
    expect(await prisma.booking.count({ where: { id: booking.id, status: "HELD" } })).toBe(1);
    expect(await prisma.mockPayment.count({ where: { bookingId: booking.id, kind: "PAYMENT", status: "TIMED_OUT" } })).toBe(1);
    await assertPersistedCapacity(prisma, fixture, 1);

    const success = await pay(api, booking.id, "p07-retry-success", "SUCCESS");
    expect(success.status()).toBe(200);
    expect((await success.json()).booking.status).toBe("CONFIRMED");
    expect(await prisma.mockPayment.count({ where: { bookingId: booking.id, kind: "PAYMENT" } })).toBe(2);
    await assertPersistedCapacity(prisma, fixture, 0, 1);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("C-01/C-02/C-03 refunds honor the exact 24-hour cutoff and cancellation releases inventory once", async ({ api, prisma, clock }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 3, 1);
    const bookings = [];
    for (let index = 0; index < 3; index++) {
      const holdResponse = await createHold(api, fixture, `c01-hold-${index}`);
      const { booking } = await holdResponse.json();
      expect((await pay(api, booking.id, `c01-pay-${index}`)).status()).toBe(200);
      bookings.push(booking);
    }
    await assertPersistedCapacity(prisma, fixture, 0, 3);
    const checkInAt = new Date(`${fixture.checkIn}T15:00:00+05:30`);
    const cutoff = new Date(checkInAt.getTime() - 24 * 60 * 60 * 1000);
    const user = await prisma.user.findUniqueOrThrow({ where: { normalizedEmail: email } });
    await prisma.session.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(cutoff.getTime() + 60 * 60 * 1000), absoluteExpiresAt: new Date(cutoff.getTime() + 60 * 60 * 1000) }
    });
    const fullRefundBefore = await (async () => {
      clock.set(new Date(cutoff.getTime() - 1));
      return cancel(api, bookings[0]!.id, "c01-cancel-before");
    })();
    expect((await fullRefundBefore.json()).refund.amountPaise).toBe(336000);
    clock.set(cutoff);
    const fullRefundAt = await cancel(api, bookings[1]!.id, "c01-cancel-at");
    expect((await fullRefundAt.json()).refund.amountPaise).toBe(336000);
    clock.set(new Date(cutoff.getTime() + 1));
    const noRefundInside = await cancel(api, bookings[2]!.id, "c02-cancel-inside");
    expect((await noRefundInside.json()).refund.amountPaise).toBe(0);
    await assertPersistedCapacity(prisma, fixture, 0, 0);
    expect(await prisma.mockPayment.count({ where: { bookingId: bookings[0]!.id, kind: "REFUND" } })).toBe(1);
    expect(await prisma.mockPayment.count({ where: { bookingId: bookings[2]!.id, kind: "REFUND" } })).toBe(0);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("C-07 repeated cancellation replays its result without a second inventory release", async ({ api, prisma }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 1);
    const holdResponse = await createHold(api, fixture, "c07-hold-key");
    const { booking } = await holdResponse.json();
    expect((await pay(api, booking.id, "c07-pay-key")).status()).toBe(200);
    const results = await Promise.all([
      cancel(api, booking.id, "c07-same-cancel-key"),
      cancel(api, booking.id, "c07-same-cancel-key")
    ]);
    expect(results.map((response) => response.status())).toEqual([200, 200]);
    expect((await results[0]!.json()).booking.status).toBe("CANCELLED");
    expect((await results[1]!.json()).booking.status).toBe("CANCELLED");
    await assertPersistedCapacity(prisma, fixture, 0, 0);
    expect(await prisma.mockPayment.count({ where: { bookingId: booking.id, kind: "REFUND" } })).toBe(1);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("I-13 simultaneous hold expiry runs release each held unit at most once", async ({ api, prisma, clock }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 3);
    const response = await createHold(api, fixture, "i13-hold-key");
    const { booking } = await response.json();
    clock.advance(10 * 60 * 1000 - 1);
    expect(await expireDueHolds(prisma, clock.now())).toBe(0);
    await assertPersistedCapacity(prisma, fixture, 1);
    clock.advance(1);
    const expired = await Promise.all([
      expireDueHolds(prisma, clock.now()),
      expireDueHolds(prisma, clock.now())
    ]);
    expect(expired.reduce((sum, value) => sum + value, 0)).toBe(1);
    expect(await prisma.booking.count({ where: { id: booking.id, status: "EXPIRED" } })).toBe(1);
    await assertPersistedCapacity(prisma, fixture, 0);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("I-10 test-injected second-night database failure rolls back the first-night update", async ({ api, prisma }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  const idempotencyKey = "i10-injected-fault-key";
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 3);
    await installInventoryUpdateFault(prisma, fixture.roomTypeId, fixture.nights[1]!);
    const response = await createHold(api, fixture, idempotencyKey);
    expect(response.status()).toBe(500);
    const error = await response.json();
    expect(error.error).toMatchObject({ code: "INTERNAL_ERROR", message: "The request could not be completed." });
    expect(JSON.stringify(error)).not.toMatch(/test-injected|P0001|stack/i);
    expect(await inventoryFaultHits(prisma)).toBe(1n);
    const rows = await prisma.inventoryNight.findMany({ where: { roomTypeId: fixture.roomTypeId } });
    expect(rows.map(({ heldUnits }) => heldUnits)).toEqual([0, 0, 0]);
    expect(await prisma.booking.count({ where: { roomTypeId: fixture.roomTypeId } })).toBe(0);
    expect(await prisma.idempotencyRecord.count({ where: { key: idempotencyKey } })).toBe(0);
  } finally {
    await removeInventoryUpdateFault(prisma);
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("P-10 test-injected inventory failure rolls back payment and confirmation", async ({ api, prisma }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  const paymentKey = "p10-injected-fault-key";
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 2);
    const holdResponse = await createHold(api, fixture, "p10-hold-key");
    const { booking } = await holdResponse.json();
    await installInventoryUpdateFault(prisma, fixture.roomTypeId, fixture.nights[0]!);
    const failedPayment = await pay(api, booking.id, paymentKey, "SUCCESS");
    expect(failedPayment.status()).toBe(500);
    expect((await failedPayment.json()).error.code).toBe("INTERNAL_ERROR");
    expect(await inventoryFaultHits(prisma)).toBe(1n);
    expect(await prisma.booking.count({ where: { id: booking.id, status: "HELD" } })).toBe(1);
    expect(await prisma.mockPayment.count({ where: { bookingId: booking.id } })).toBe(0);
    expect(await prisma.idempotencyRecord.count({ where: { key: paymentKey } })).toBe(0);
    await assertPersistedCapacity(prisma, fixture, 1);
  } finally {
    await removeInventoryUpdateFault(prisma);
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("C-10 test-injected booking failure rolls back cancellation inventory release", async ({ api, prisma }) => {
  let email: string | undefined;
  let fixture: RoomFixture | undefined;
  const cancellationKey = "c10-injected-fault-key";
  try {
    email = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 2);
    const holdResponse = await createHold(api, fixture, "c10-hold-key");
    const { booking } = await holdResponse.json();
    expect((await pay(api, booking.id, "c10-pay-key")).status()).toBe(200);
    await installBookingUpdateFault(prisma, booking.id);
    const failedCancellation = await cancel(api, booking.id, cancellationKey);
    expect(failedCancellation.status()).toBe(500);
    expect((await failedCancellation.json()).error.code).toBe("INTERNAL_ERROR");
    expect(await bookingFaultHits(prisma)).toBe(1n);
    expect(await prisma.booking.count({ where: { id: booking.id, status: "CONFIRMED" } })).toBe(1);
    expect(await prisma.mockPayment.count({ where: { bookingId: booking.id, kind: "REFUND" } })).toBe(0);
    expect(await prisma.idempotencyRecord.count({ where: { key: cancellationKey } })).toBe(0);
    await assertPersistedCapacity(prisma, fixture, 0, 1);
  } finally {
    await removeBookingUpdateFault(prisma);
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("X-01 foreign users cannot read, pay, or cancel another user's booking", async ({ api, apiBaseURL, prisma }) => {
  let ownerEmail: string | undefined;
  let foreignEmail: string | undefined;
  let fixture: RoomFixture | undefined;
  const foreign = await createVersionedApiContext(apiBaseURL, { origin: process.env.APP_ORIGIN ?? "http://localhost:3000" });
  try {
    ownerEmail = await createCustomer(api);
    fixture = await createRoomFixture(prisma, 1, 2);
    const holdResponse = await createHold(api, fixture, "x01-owner-hold");
    const { booking } = await holdResponse.json();
    foreignEmail = await createCustomer(foreign);
    expect((await foreign.get(`/bookings/${booking.id}`)).status()).toBe(404);
    expect((await pay(foreign, booking.id, "x01-foreign-pay")).status()).toBe(404);
    expect((await cancel(foreign, booking.id, "x01-foreign-cancel")).status()).toBe(404);
    expect(await prisma.booking.count({ where: { id: booking.id, status: "HELD" } })).toBe(1);
    expect(await prisma.mockPayment.count({ where: { bookingId: booking.id } })).toBe(0);
    await assertPersistedCapacity(prisma, fixture, 1);
  } finally {
    await foreign.dispose();
    if (fixture) await removeRoomFixture(prisma, fixture);
    const emails = [ownerEmail, foreignEmail].filter((email): email is string => Boolean(email));
    if (emails.length) await prisma.user.deleteMany({ where: { normalizedEmail: { in: emails } } });
  }
});
