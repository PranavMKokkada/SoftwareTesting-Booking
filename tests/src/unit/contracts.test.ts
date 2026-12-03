import { describe, expect, it } from "vitest";
import { CreateHoldBodySchema, DateStringSchema, RegisterBodySchema } from "@hotel/contracts";

describe("shared request contracts", () => {
  it("accepts an integer room count and rejects implicit JSON coercion", () => {
    const base = { roomTypeId: "00000000-0000-4000-8000-000000000101", checkIn: "2026-12-04", checkOut: "2026-12-05", guests: 1 };
    expect(CreateHoldBodySchema.safeParse({ ...base, rooms: 1 }).success).toBe(true);
    expect(CreateHoldBodySchema.safeParse({ ...base, rooms: "1" }).success).toBe(false);
    expect(CreateHoldBodySchema.safeParse({ ...base, rooms: 1.5 }).success).toBe(false);
  });

  it("rejects client-supplied quote fields", () => {
    expect(CreateHoldBodySchema.safeParse({
      roomTypeId: "00000000-0000-4000-8000-000000000101",
      checkIn: "2026-12-04",
      checkOut: "2026-12-05",
      rooms: 1,
      guests: 1,
      totalPaise: 1
    }).success).toBe(false);
  });

  it("requires a strict date shape and valid registration fields", () => {
    expect(DateStringSchema.safeParse("2026-12-04").success).toBe(true);
    expect(DateStringSchema.safeParse("2026-2-4").success).toBe(false);
    expect(RegisterBodySchema.safeParse({ name: "A", email: "a@example.test", password: "TwelveChars!" }).success).toBe(true);
    expect(RegisterBodySchema.safeParse({ name: "A", email: "a@example.test", password: "short" }).success).toBe(false);
  });
});
