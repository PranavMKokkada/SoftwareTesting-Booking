import { expect, test } from "../support/api-fixture.js";
import { searchDates, searchHotels } from "../support/api.js";

test("S-02 unknown city returns an empty result set", async ({ api }) => {
  const dates = searchDates();
  const response = await searchHotels(api, {
    city: `No Hotel City ${Date.now()}`,
    ...dates,
    guests: 1,
    rooms: 1
  });
  expect(response.status()).toBe(200);
  expect((await response.json()).results).toEqual([]);
});

test("S-01 city matching is case insensitive", async ({ api }) => {
  const dates = searchDates();
  const exact = await searchHotels(api, { city: "Bengaluru", ...dates, guests: 1, rooms: 1 });
  const caseVariant = await searchHotels(api, { city: "bEnGaLuRu", ...dates, guests: 1, rooms: 1 });
  expect(exact.status()).toBe(200);
  expect(caseVariant.status()).toBe(200);
  const exactIds = (await exact.json()).results.map((stay: { roomTypeId: string }) => stay.roomTypeId);
  const variantIds = (await caseVariant.json()).results.map((stay: { roomTypeId: string }) => stay.roomTypeId);
  expect(variantIds).toEqual(exactIds);
  expect(exactIds.length).toBeGreaterThan(0);
});

test("S-06 checkout before check-in is rejected", async ({ api }) => {
  const dates = searchDates();
  const response = await searchHotels(api, {
    checkIn: dates.checkOut,
    checkOut: dates.checkIn,
    guests: 1,
    rooms: 1
  });
  expect(response.status()).toBe(400);
});

test("S-03 check-in today is rejected while tomorrow is accepted", async ({ api }) => {
  const today = searchDates(0, 1);
  const tomorrow = searchDates(1, 1);
  expect((await searchHotels(api, { city: "Unknown", ...today, guests: 1, rooms: 1 })).status()).toBe(400);
  expect((await searchHotels(api, { city: "Unknown", ...tomorrow, guests: 1, rooms: 1 })).status()).toBe(200);
});

test("S-04 check-in day 180 is accepted and day 181 is rejected", async ({ api }) => {
  const day180 = searchDates(180, 1);
  const day181 = searchDates(181, 1);
  expect((await searchHotels(api, { city: "Unknown", ...day180, guests: 1, rooms: 1 })).status()).toBe(200);
  expect((await searchHotels(api, { city: "Unknown", ...day181, guests: 1, rooms: 1 })).status()).toBe(400);
});

test("S-05 stay lengths 0, 1, 14 and 15 enforce the inclusive 1-to-14-night range", async ({ api }) => {
  const oneNight = searchDates(1, 1);
  const fourteenNights = searchDates(1, 14);
  const fifteenNights = searchDates(1, 15);
  expect((await searchHotels(api, { checkIn: oneNight.checkIn, checkOut: oneNight.checkIn, guests: 1, rooms: 1 })).status()).toBe(400);
  expect((await searchHotels(api, { ...oneNight, guests: 1, rooms: 1 })).status()).toBe(200);
  expect((await searchHotels(api, { ...fourteenNights, guests: 1, rooms: 1 })).status()).toBe(200);
  expect((await searchHotels(api, { ...fifteenNights, guests: 1, rooms: 1 })).status()).toBe(400);
});

test("S-08 nightly price bounds include both endpoints", async ({ api }) => {
  const dates = searchDates();
  const response = await searchHotels(api, {
    city: "Bengaluru",
    ...dates,
    guests: 1,
    rooms: 1,
    minPricePaise: 320000,
    maxPricePaise: 320000
  });
  expect(response.status()).toBe(200);
  expect((await response.json()).results.map((stay: { nightlyRatePaise: number }) => stay.nightlyRatePaise)).toEqual([320000]);
});

test("S-09 price sorting is deterministic in ascending and descending order", async ({ api }) => {
  const dates = searchDates();
  const ascending = await searchHotels(api, { city: "Bengaluru", ...dates, guests: 1, rooms: 1, sort: "price_asc" });
  const descending = await searchHotels(api, { city: "Bengaluru", ...dates, guests: 1, rooms: 1, sort: "price_desc" });
  const ascRates = (await ascending.json()).results.map((stay: { nightlyRatePaise: number }) => stay.nightlyRatePaise);
  const descRates = (await descending.json()).results.map((stay: { nightlyRatePaise: number }) => stay.nightlyRatePaise);
  expect(ascRates).toEqual([...ascRates].sort((left: number, right: number) => left - right));
  expect(descRates).toEqual([...descRates].sort((left: number, right: number) => right - left));
  expect(descRates).toEqual([...ascRates].reverse());
});

test("S-07 invalid calendar dates return a safe validation error", async ({ api }) => {
  const response = await searchHotels(api, {
    checkIn: "2027-02-29",
    checkOut: "2027-03-01",
    guests: 1,
    rooms: 1
  });
  expect(response.status()).toBe(400);
  expect(await response.text()).not.toMatch(/Prisma|stack|node_modules|SELECT/i);
});

test("S-12 city injection payload is handled as plain data", async ({ api }) => {
  const dates = searchDates();
  const response = await searchHotels(api, {
    city: "' OR 1=1 --",
    ...dates,
    guests: 1,
    rooms: 1
  });
  expect(response.status()).toBe(200);
  expect((await response.json()).results).toEqual([]);
});
