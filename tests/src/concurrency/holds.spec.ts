import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "../support/api-fixture.js";
import { randomUUID } from "node:crypto";
import { assertPersistedCapacity, createRoomFixture, removeRoomFixture, type RoomFixture } from "../support/inventory-fixture.js";
import { registerCustomer } from "../support/api.js";
import { installSerializationConflicts, removeSerializationConflictFault, serializationConflictHits } from "../support/transaction-faults.js";

async function fireHoldRequests(
  request: APIRequestContext,
  fixture: RoomFixture,
  count: number,
  prefix: string
): Promise<Array<{ status: number; body: string }>> {
  const responses = await Promise.all(Array.from({ length: count }, (_, index) => request.post("/bookings/holds", {
    headers: { "Idempotency-Key": `${prefix}-${index}-${randomUUID()}` },
    data: {
      roomTypeId: fixture.roomTypeId,
      checkIn: fixture.checkIn,
      checkOut: fixture.checkOut,
      rooms: 1,
      guests: 1
    }
  })));
  return Promise.all(responses.map(async (response) => ({ status: response.status(), body: await response.text() })));
}

test("I-07 twenty simultaneous holds for the last unit never oversell across ten repetitions", async ({ api, prisma }) => {
  const fixtures: RoomFixture[] = [];
  let email: string | undefined;
  try {
    const registration = await registerCustomer(api);
    expect(registration.response.status()).toBe(201);
    email = registration.email.toLowerCase();

    for (let run = 0; run < 10; run++) {
      const fixture = await createRoomFixture(prisma, 1, 3);
      fixtures.push(fixture);
      const statuses = await fireHoldRequests(api, fixture, 20, `i07-${run}`);
      await assertPersistedCapacity(prisma, fixture, 1);
      const statusCodes = statuses.map(({ status }) => status);
      const successfulHolds = statuses.filter(({ status }) => status === 201);
      const conflicts = statuses.filter(({ status }) => status === 409);
      const otherStatuses = statuses.filter(({ status }) => status !== 201 && status !== 409);
      const distribution = statusCodes.reduce<Record<string, number>>((counts, status) => {
        counts[status] = (counts[status] ?? 0) + 1;
        return counts;
      }, {});
      await expect(prisma.booking.count({
        where: { roomTypeId: fixture.roomTypeId, status: "HELD", checkIn: new Date(`${fixture.checkIn}T00:00:00.000Z`), checkOut: new Date(`${fixture.checkOut}T00:00:00.000Z`) }
      })).resolves.toBe(1);
      const heldBooking = await prisma.booking.findFirst({ where: { roomTypeId: fixture.roomTypeId, status: "HELD" } });
      if (!heldBooking) throw new Error("Persisted hold was not found after the successful request.");
      expect(await prisma.bookingNight.count({ where: { bookingId: heldBooking.id } })).toBe(3);
      expect({ successful: successfulHolds.length, conflicts: conflicts.length, otherStatuses }, `HTTP status distribution ${JSON.stringify(distribution)}; unexpected bodies ${JSON.stringify(otherStatuses)}`).toEqual({ successful: 1, conflicts: 19, otherStatuses: [] });
      expect(distribution).toEqual({ 201: 1, 409: 19 });
    }
  } finally {
    for (const fixture of fixtures.reverse()) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("I-08 fifty simultaneous holds for two units stay within persisted capacity", async ({ api, prisma }) => {
  let fixture: RoomFixture | undefined;
  let email: string | undefined;
  try {
    const registration = await registerCustomer(api);
    expect(registration.response.status()).toBe(201);
    email = registration.email.toLowerCase();
    fixture = await createRoomFixture(prisma, 2, 2);
    const statuses = await fireHoldRequests(api, fixture, 50, "i08");
    await assertPersistedCapacity(prisma, fixture, 2);
    const statusCodes = statuses.map(({ status }) => status);
    const successfulHolds = statuses.filter(({ status }) => status === 201);
    const conflicts = statuses.filter(({ status }) => status === 409);
    const otherStatuses = statuses.filter(({ status }) => status !== 201 && status !== 409);
    const distribution = statusCodes.reduce<Record<string, number>>((counts, status) => {
      counts[status] = (counts[status] ?? 0) + 1;
      return counts;
    }, {});
    expect(await prisma.booking.count({ where: { roomTypeId: fixture.roomTypeId, status: "HELD" } })).toBe(2);
    expect({ successful: successfulHolds.length, conflicts: conflicts.length, otherStatuses }, `HTTP status distribution ${JSON.stringify(distribution)}; unexpected bodies ${JSON.stringify(otherStatuses)}`).toEqual({ successful: 2, conflicts: 48, otherStatuses: [] });
    expect(distribution).toEqual({ 201: 2, 409: 48 });
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("I-09 concurrent overlapping multi-night holds preserve every nightly capacity", async ({ api, prisma }) => {
  let fixture: RoomFixture | undefined;
  let email: string | undefined;
  try {
    const registration = await registerCustomer(api);
    expect(registration.response.status()).toBe(201);
    email = registration.email.toLowerCase();
    fixture = await createRoomFixture(prisma, 1, 3);
    const date = (night: Date) => night.toISOString().slice(0, 10);
    const starts = [
      { checkIn: date(fixture.nights[0]!), checkOut: date(fixture.nights[2]!) },
      { checkIn: date(fixture.nights[1]!), checkOut: date(new Date(fixture.nights[2]!.getTime() + 86_400_000)) }
    ];
    const responses = await Promise.all(Array.from({ length: 20 }, (_, index) => {
      const range = starts[index % 2]!;
      return api.post("/bookings/holds", {
        headers: { "Idempotency-Key": `i09-overlap-${index}-${randomUUID()}` },
        data: { roomTypeId: fixture!.roomTypeId, ...range, rooms: 1, guests: 1 }
      });
    }));
    const rows = await prisma.inventoryNight.findMany({ where: { roomTypeId: fixture.roomTypeId }, orderBy: { night: "asc" } });
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      expect(row.heldUnits).toBeGreaterThanOrEqual(0);
      expect(row.soldUnits).toBeGreaterThanOrEqual(0);
      expect(row.heldUnits + row.soldUnits).toBeLessThanOrEqual(row.totalUnits);
    }
    expect(responses.filter((response) => response.status() === 201)).toHaveLength(1);
    expect(responses.filter((response) => response.status() === 409)).toHaveLength(19);
    expect(responses.every((response) => response.status() === 201 || response.status() === 409)).toBe(true);
    expect([[1, 1, 0], [0, 1, 1]]).toContainEqual(rows.map(({ heldUnits }) => heldUnits));
    expect(rows[0]!.heldUnits + rows[2]!.heldUnits).toBe(1);
    expect(rows[1]!.heldUnits).toBe(1);
    expect(await prisma.booking.count({ where: { roomTypeId: fixture.roomTypeId, status: "HELD" } })).toBe(1);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("I-11 retries a test-injected serialization conflict without duplicate held inventory", async ({ api, prisma }) => {
  let fixture: RoomFixture | undefined;
  let email: string | undefined;
  try {
    const registration = await registerCustomer(api);
    expect(registration.response.status()).toBe(201);
    email = registration.email.toLowerCase();
    fixture = await createRoomFixture(prisma, 1, 2);
    await installSerializationConflicts(prisma, fixture.roomTypeId, fixture.nights[0]!);
    const response = await api.post("/bookings/holds", {
      headers: { "Idempotency-Key": "i11-retry-once-key" },
      data: { roomTypeId: fixture.roomTypeId, checkIn: fixture.checkIn, checkOut: fixture.checkOut, rooms: 1, guests: 1 }
    });
    expect(response.status()).toBe(201);
    expect(await serializationConflictHits(prisma)).toBe(2n);
    expect(await prisma.booking.count({ where: { roomTypeId: fixture.roomTypeId, status: "HELD" } })).toBe(1);
    await assertPersistedCapacity(prisma, fixture, 1);
  } finally {
    await removeSerializationConflictFault(prisma);
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});

test("I-11 stops retrying after the transaction retry bound without writing a partial hold", async ({ api, prisma }) => {
  let fixture: RoomFixture | undefined;
  let email: string | undefined;
  const idempotencyKey = "i11-bounded-retry-key";
  try {
    const registration = await registerCustomer(api);
    expect(registration.response.status()).toBe(201);
    email = registration.email.toLowerCase();
    fixture = await createRoomFixture(prisma, 1, 2);
    await installSerializationConflicts(prisma, fixture.roomTypeId, fixture.nights[0]!, 4);
    const response = await api.post("/bookings/holds", {
      headers: { "Idempotency-Key": idempotencyKey },
      data: { roomTypeId: fixture.roomTypeId, checkIn: fixture.checkIn, checkOut: fixture.checkOut, rooms: 1, guests: 1 }
    });
    expect(response.status()).toBe(409);
    expect((await response.json()).error.code).toBe("TRANSACTION_RETRY_EXHAUSTED");
    expect(await serializationConflictHits(prisma)).toBe(4n);
    expect(await prisma.booking.count({ where: { roomTypeId: fixture.roomTypeId } })).toBe(0);
    expect(await prisma.idempotencyRecord.count({ where: { key: idempotencyKey } })).toBe(0);
    await assertPersistedCapacity(prisma, fixture, 0);
  } finally {
    await removeSerializationConflictFault(prisma);
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});
