import type { BookingStatus, QuoteDto } from "@hotel/contracts";

export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly statusCode = 400
  ) {
    super(message);
    this.name = "DomainError";
  }
}

const DAY_MS = 86_400_000;

export function parseHotelDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new DomainError("INVALID_DATE", "Use a valid YYYY-MM-DD date.");
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new DomainError("INVALID_DATE", "Use a valid YYYY-MM-DD date.");
  }
  return date;
}

export function hotelDateString(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function stayNights(checkIn: string, checkOut: string, now: Date): Date[] {
  const first = parseHotelDate(checkIn);
  const last = parseHotelDate(checkOut);
  const count = (last.getTime() - first.getTime()) / DAY_MS;
  if (!Number.isInteger(count) || count < 1 || count > 14) {
    throw new DomainError("INVALID_STAY", "A stay must be between 1 and 14 nights.");
  }
  const daysAhead = (first.getTime() - parseHotelDate(hotelDateString(now)).getTime()) / DAY_MS;
  if (daysAhead < 1 || daysAhead > 180) {
    throw new DomainError("INVALID_CHECK_IN", "Check-in must be 1 to 180 days from today.");
  }
  return Array.from({ length: count }, (_, index) => new Date(first.getTime() + index * DAY_MS));
}

export function roundHalfUp(numerator: number, denominator: number): number {
  if (!Number.isSafeInteger(numerator) || numerator < 0 || !Number.isSafeInteger(denominator) || denominator < 1) {
    throw new DomainError("INVALID_AMOUNT", "Amount must be a non-negative safe integer.");
  }
  return Math.floor((numerator + Math.floor(denominator / 2)) / denominator);
}

export function quoteStay(nightlyRatesPaise: number[], rooms: number, couponCode?: string): QuoteDto {
  if (!Number.isInteger(rooms) || rooms < 1 || rooms > 3 || nightlyRatesPaise.length < 1 || nightlyRatesPaise.length > 14) {
    throw new DomainError("INVALID_QUOTE", "The room count or stay length is invalid.");
  }
  if (nightlyRatesPaise.some((rate) => !Number.isSafeInteger(rate) || rate < 0)) {
    throw new DomainError("INVALID_RATE", "Nightly rates must be non-negative integer paise.");
  }
  const normalizedCoupon = couponCode?.trim().toUpperCase();
  if (normalizedCoupon && normalizedCoupon !== "SAVE10") {
    throw new DomainError("INVALID_COUPON", "This coupon is not valid.");
  }
  const subtotalPaise = nightlyRatesPaise.reduce((sum, rate) => sum + rate * rooms, 0);
  if (!Number.isSafeInteger(subtotalPaise)) {
    throw new DomainError("INVALID_AMOUNT", "The quote exceeds the supported amount.");
  }
  const discountPaise = normalizedCoupon ? roundHalfUp(subtotalPaise, 10) : 0;
  const discountedSubtotal = subtotalPaise - discountPaise;
  const serviceFeePaise = roundHalfUp(discountedSubtotal * 5, 100);
  const totalPaise = discountedSubtotal + serviceFeePaise;
  return {
    currency: "INR",
    nightlyRatesPaise: [...nightlyRatesPaise],
    subtotalPaise,
    discountPaise,
    serviceFeePaise,
    totalPaise,
    couponCode: normalizedCoupon ?? null
  };
}

export function cancellationRefundPaise(checkIn: string, now: Date, totalPaise: number): number {
  const checkInDate = parseHotelDate(checkIn).toISOString().slice(0, 10);
  const checkInAt = new Date(`${checkInDate}T15:00:00+05:30`);
  return now.getTime() <= checkInAt.getTime() - DAY_MS ? totalPaise : 0;
}

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return (from === "HELD" && (to === "CONFIRMED" || to === "EXPIRED")) ||
    (from === "CONFIRMED" && to === "CANCELLED");
}

export function requireIdempotencyKey(value: unknown): string {
  if (typeof value !== "string" || value.length < 8 || value.length > 128) {
    throw new DomainError("IDEMPOTENCY_KEY_REQUIRED", "A valid Idempotency-Key header is required.", 400);
  }
  return value;
}
