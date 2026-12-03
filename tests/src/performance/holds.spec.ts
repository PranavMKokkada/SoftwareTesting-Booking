import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { expect, test } from "../support/api-fixture.js";
import { registerCustomer } from "../support/api.js";
import { assertPersistedCapacity, createRoomFixture, removeRoomFixture, type RoomFixture } from "../support/inventory-fixture.js";

test("N-02 twenty simultaneous holds for the last unit record p95 and preserve persisted capacity", async ({ api, prisma }, testInfo) => {
  let fixture: RoomFixture | undefined;
  let email: string | undefined;
  try {
    const registration = await registerCustomer(api);
    expect(registration.response.status()).toBe(201);
    email = registration.email.toLowerCase();
    fixture = await createRoomFixture(prisma, 1, 2);
    const samples: number[] = [];
    const responses = await Promise.all(Array.from({ length: 20 }, async (_, index) => {
      const started = performance.now();
      const response = await api.post("/bookings/holds", {
        headers: { "Idempotency-Key": `n02-last-unit-${index}-${randomUUID()}` },
        data: { roomTypeId: fixture!.roomTypeId, checkIn: fixture!.checkIn, checkOut: fixture!.checkOut, rooms: 1, guests: 1 }
      });
      samples.push(performance.now() - started);
      return response;
    }));
    await assertPersistedCapacity(prisma, fixture, 1);
    const statusCounts = responses.reduce<Record<string, number>>((counts, response) => {
      const status = String(response.status());
      counts[status] = (counts[status] ?? 0) + 1;
      return counts;
    }, {});
    expect(statusCounts).toEqual({ "201": 1, "409": 19 });
    expect(await prisma.booking.count({ where: { roomTypeId: fixture.roomTypeId, status: "HELD" } })).toBe(1);
    const sorted = [...samples].sort((left, right) => left - right);
    const p95Ms = Number(sorted[Math.ceil(sorted.length * 0.95) - 1]!.toFixed(2));
    const evidence = {
      testId: "N-02",
      concurrency: 20,
      availableUnits: 1,
      samples: samples.length,
      statusCounts,
      latencyMs: { p50: Number(sorted[Math.ceil(sorted.length * 0.5) - 1]!.toFixed(2)), p95: p95Ms, p99: Number(sorted[Math.ceil(sorted.length * 0.99) - 1]!.toFixed(2)) }
    };
    testInfo.annotations.push({ type: "measured-latency", description: JSON.stringify(evidence) });
    await testInfo.attach("n02-concurrent-holds.json", { body: JSON.stringify(evidence, null, 2), contentType: "application/json" });
    console.info(`N-02 measurement ${JSON.stringify(evidence)}`);
  } finally {
    if (fixture) await removeRoomFixture(prisma, fixture);
    if (email) await prisma.user.deleteMany({ where: { normalizedEmail: email } });
  }
});
