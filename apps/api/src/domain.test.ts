import { describe, expect, it } from "vitest";
import {
  DomainError,
  cancellationRefundPaise,
  canTransition,
  hotelDateString,
  parseHotelDate,
  quoteStay,
  requireIdempotencyKey,
  roundHalfUp,
  stayNights
} from "./domain.js";

const now = new Date("2026-12-01T06:30:00.000Z");

function expectDomainError(action: () => unknown, code: string): void {
  let caught: unknown;
  try {
    action();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(DomainError);
  expect(caught).toHaveProperty("code", code);
}

describe("hotel date rules", () => {
  it("accepts the inclusive check-in and exclusive checkout range", () => {
    const nights = stayNights("2026-12-02", "2026-12-16", now);
    expect(nights).toHaveLength(14);
    expect(nights[0]).toEqual(new Date("2026-12-02T00:00:00.000Z"));
    expect(nights.at(-1)).toEqual(new Date("2026-12-15T00:00:00.000Z"));
  });

  it.each([
    ["2026-12-01", "2026-12-02", "INVALID_CHECK_IN"],
    ["2026-12-02", "2026-12-02", "INVALID_STAY"],
    ["2026-12-02", "2026-12-18", "INVALID_STAY"],
    ["2026-12-01", "2026-12-03", "INVALID_CHECK_IN"],
    ["2027-05-31", "2027-06-01", "INVALID_CHECK_IN"]
  ])("rejects invalid stay %s to %s", (checkIn, checkOut, code) => {
    expectDomainError(() => stayNights(checkIn, checkOut, now), code);
  });

  it("parses strict ISO calendar dates and rejects malformed or impossible dates", () => {
    expect(parseHotelDate("2026-12-01")).toEqual(new Date("2026-12-01T00:00:00.000Z"));
    for (const value of ["2026-12-1", "x2026-12-01", "2026-12-01x", "2026-02-29", "2026-13-01"]) {
      expectDomainError(() => parseHotelDate(value), "INVALID_DATE");
    }
  });

  it("uses Asia/Kolkata dates at midnight and at the 180-day boundary", () => {
    const beforeLocalMidnight = new Date("2026-12-01T18:29:59.999Z");
    const atLocalMidnight = new Date("2026-12-01T18:30:00.000Z");
    expect(hotelDateString(beforeLocalMidnight)).toBe("2026-12-01");
    expect(hotelDateString(atLocalMidnight)).toBe("2026-12-02");
    expect(stayNights("2026-12-02", "2026-12-03", beforeLocalMidnight)).toEqual([
      new Date("2026-12-02T00:00:00.000Z")
    ]);
    expectDomainError(() => stayNights("2026-12-02", "2026-12-03", atLocalMidnight), "INVALID_CHECK_IN");
    expect(stayNights("2027-05-30", "2027-05-31", now)).toEqual([
      new Date("2027-05-30T00:00:00.000Z")
    ]);
  });
});

describe("integer paise pricing", () => {
  it("rounds half up and returns the complete documented quote", () => {
    expect(roundHalfUp(0, 1)).toBe(0);
    expect(roundHalfUp(1, 2)).toBe(1);
    expect(roundHalfUp(2, 3)).toBe(1);
    expect(roundHalfUp(3, 2)).toBe(2);
    expect(roundHalfUp(5, 10)).toBe(1);
    expect(quoteStay([320_000, 320_000, 320_000], 1)).toEqual({
      currency: "INR",
      nightlyRatesPaise: [320_000, 320_000, 320_000],
      subtotalPaise: 960_000,
      discountPaise: 0,
      serviceFeePaise: 48_000,
      totalPaise: 1_008_000,
      couponCode: null
    });
    expect(quoteStay([320_000, 320_000, 320_000], 1, "save10")).toEqual({
      currency: "INR",
      nightlyRatesPaise: [320_000, 320_000, 320_000],
      subtotalPaise: 960_000,
      discountPaise: 96_000,
      serviceFeePaise: 43_200,
      totalPaise: 907_200,
      couponCode: "SAVE10"
    });
  });

  it("multiplies room inventory into a copied quote snapshot", () => {
    const rates = [101, 103];
    const quote = quoteStay(rates, 2, " save10 ");
    expect(quote).toEqual({
      currency: "INR",
      nightlyRatesPaise: [101, 103],
      subtotalPaise: 408,
      discountPaise: 41,
      serviceFeePaise: 18,
      totalPaise: 385,
      couponCode: "SAVE10"
    });
    rates[0] = 999_999;
    expect(quote.nightlyRatesPaise).toEqual([101, 103]);
  });

  it("accepts the room-count and stay-length limits", () => {
    expect(quoteStay([0], 1).totalPaise).toBe(0);
    expect(quoteStay(Array.from({ length: 14 }, () => 0), 3).totalPaise).toBe(0);
  });

  it("rejects invalid room counts and stay lengths", () => {
    for (const rooms of [0, 1.5, 4]) {
      expectDomainError(() => quoteStay([100], rooms), "INVALID_QUOTE");
    }
    expectDomainError(() => quoteStay([], 1), "INVALID_QUOTE");
    expectDomainError(() => quoteStay(Array.from({ length: 15 }, () => 100), 1), "INVALID_QUOTE");
  });

  it("rejects invalid rates, amounts, coupons and half-up inputs", () => {
    expectDomainError(() => quoteStay([100], 1, "UNKNOWN"), "INVALID_COUPON");
    for (const rate of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expectDomainError(() => quoteStay([rate], 1), "INVALID_RATE");
    }
    expectDomainError(() => quoteStay([100, -1], 1), "INVALID_RATE");
    expectDomainError(() => quoteStay([Number.MAX_SAFE_INTEGER], 2), "INVALID_AMOUNT");
    expectDomainError(() => quoteStay([Number.MAX_SAFE_INTEGER], 1), "INVALID_AMOUNT");

    const invalidAmountPairs: Array<[number, number]> = [
      [-1, 1],
      [1.5, 1],
      [Number.MAX_SAFE_INTEGER + 1, 1],
      [1, 0],
      [1, 0.5],
      [1, Number.MAX_SAFE_INTEGER + 1]
    ];
    for (const [numerator, denominator] of invalidAmountPairs) {
      expectDomainError(() => roundHalfUp(numerator, denominator), "INVALID_AMOUNT");
    }
  });
});

describe("refund cutoff and booking transitions", () => {
  it("refunds at the exact cutoff but not one millisecond later", () => {
    const checkIn = "2026-12-04";
    const cutoff = new Date("2026-12-03T09:30:00.000Z");
    expect(cancellationRefundPaise(checkIn, cutoff, 10_080_000)).toBe(10_080_000);
    expect(cancellationRefundPaise(checkIn, new Date(cutoff.getTime() + 1), 10_080_000)).toBe(0);
  });

  it("allows only the defined state transitions", () => {
    const states = ["HELD", "CONFIRMED", "EXPIRED", "CANCELLED"] as const;
    const allowed = new Set([
      "HELD:CONFIRMED",
      "HELD:EXPIRED",
      "CONFIRMED:CANCELLED"
    ]);
    for (const from of states) {
      for (const to of states) {
        expect(canTransition(from, to)).toBe(allowed.has(`${from}:${to}`));
      }
    }
  });
});

describe("idempotency keys", () => {
  it("accepts values at both supported length boundaries", () => {
    expect(requireIdempotencyKey("12345678")).toBe("12345678");
    const longestKey = "k".repeat(128);
    expect(requireIdempotencyKey(longestKey)).toBe(longestKey);
  });

  it.each([undefined, null, 42, "", "1234567", "k".repeat(129)])(
    "rejects invalid key %s",
    (value) => {
      expectDomainError(() => requireIdempotencyKey(value), "IDEMPOTENCY_KEY_REQUIRED");
    }
  );
});
