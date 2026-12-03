import { randomUUID } from "node:crypto";
import type { APIRequestContext, APIResponse } from "@playwright/test";

export const customerPassword = "TestCustomerPass123!";

export function uniqueEmail(prefix = "customer"): string {
  return `${prefix}-${randomUUID()}@example.test`;
}

export async function registerCustomer(
  request: APIRequestContext,
  overrides: Partial<{ name: string; email: string; password: string }> = {}
): Promise<{ email: string; password: string; response: APIResponse }> {
  const email = overrides.email ?? uniqueEmail();
  const password = overrides.password ?? customerPassword;
  const response = await request.post("/auth/register", {
    data: { name: overrides.name ?? "Test Guest", email, password }
  });
  return { email, password, response };
}

export async function loginCustomer(
  request: APIRequestContext,
  email: string,
  password = customerPassword
): Promise<APIResponse> {
  return request.post("/auth/login", { data: { email, password } });
}

export function searchDates(daysFromToday = 3, nights = 2): { checkIn: string; checkOut: string } {
  const referenceDate = process.env.HOTEL_TEST_NOW ? new Date(process.env.HOTEL_TEST_NOW) : new Date();
  if (!Number.isFinite(referenceDate.getTime())) throw new Error("HOTEL_TEST_NOW must be a valid ISO timestamp.");
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(referenceDate);
  const part = (type: string) => parts.find((value) => value.type === type)?.value;
  const year = Number(part("year"));
  const month = Number(part("month"));
  const day = Number(part("day"));
  const checkIn = new Date(Date.UTC(year, month - 1, day + daysFromToday));
  const checkOut = new Date(Date.UTC(year, month - 1, day + daysFromToday + nights));
  return { checkIn: toDateString(checkIn), checkOut: toDateString(checkOut) };
}

function toDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function searchHotels(
  request: APIRequestContext,
  params: Record<string, string | number>
): Promise<APIResponse> {
  const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]));
  return request.get(`/hotels?${query.toString()}`);
}
