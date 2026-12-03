import { randomUUID } from "node:crypto";
import { expect, test } from "../support/api-fixture.js";
import { customerPassword, registerCustomer, uniqueEmail } from "../support/api.js";

test("A-07 login abuse is rate limited by IP and normalized account", async ({ api }) => {
  test.setTimeout(75_000);
  const email = uniqueEmail("rate-limit");
  const responses = [];
  for (let attempt = 0; attempt < 6; attempt++) {
    responses.push(await api.post("/auth/login", { data: { email, password: "WrongPassword123!" } }));
  }
  expect(responses.slice(0, 5).map((response) => response.status())).toEqual([401, 401, 401, 401, 401]);
  expect(responses[5]?.status()).toBe(429);
  expect((await responses[5]!.json()).error.code).toBe("RATE_LIMITED");
  await new Promise<void>((resolve) => setTimeout(resolve, 60_100));
  expect((await api.post("/auth/login", { data: { email, password: "WrongPassword123!" } })).status()).toBe(401);
});

test("A-09 idle expiry is valid 1ms before and rejected 1ms after", async ({ api, prisma, clock }) => {
  const { email, response: registered } = await registerCustomer(api);
  expect(registered.status()).toBe(201);
  const user = await prisma.user.findUniqueOrThrow({ where: { normalizedEmail: email.toLowerCase() } });
  const session = await prisma.session.findFirstOrThrow({ where: { userId: user.id } });
  const expiry = new Date(clock.now().getTime() + 1);
  await prisma.session.update({ where: { id: session.id }, data: { expiresAt: expiry, absoluteExpiresAt: new Date(expiry.getTime() + 60_000) } });

  clock.set(new Date(expiry.getTime() - 1));
  expect((await api.get("/auth/me")).status()).toBe(200);
  await prisma.session.update({ where: { id: session.id }, data: { expiresAt: expiry } });
  clock.set(new Date(expiry.getTime() + 1));
  expect((await api.get("/auth/me")).status()).toBe(401);
});

test("A-10 absolute session expiry is enforced independently of activity", async ({ api, prisma, clock }) => {
  const { email, response: registered } = await registerCustomer(api);
  expect(registered.status()).toBe(201);
  const user = await prisma.user.findUniqueOrThrow({ where: { normalizedEmail: email.toLowerCase() } });
  const session = await prisma.session.findFirstOrThrow({ where: { userId: user.id } });
  const absoluteExpiry = new Date(clock.now().getTime() + 1);
  await prisma.session.update({ where: { id: session.id }, data: { expiresAt: absoluteExpiry, absoluteExpiresAt: absoluteExpiry } });

  clock.set(new Date(absoluteExpiry.getTime() - 1));
  expect((await api.get("/auth/me")).status()).toBe(200);
  clock.set(new Date(absoluteExpiry.getTime() + 1));
  expect((await api.get("/auth/me")).status()).toBe(401);
});

test("X-02 registration cannot elevate role through a client payload", async ({ api, prisma }) => {
  const email = uniqueEmail("role-escalation");
  const escalation = await api.post("/auth/register", {
    data: { name: "Not Admin", email, password: customerPassword, role: "ADMIN" }
  });
  expect(escalation.status()).toBe(400);
  expect(await prisma.user.findUnique({ where: { normalizedEmail: email.toLowerCase() } })).toBeNull();

  const registration = await registerCustomer(api);
  expect(registration.response.status()).toBe(201);
  const me = await api.get("/auth/me");
  expect((await me.json()).user.role).toBe("CUSTOMER");
  expect((await api.get("/admin/hotels")).status()).toBe(403);
});

test("X-08 oversized JSON is rejected safely without registration", async ({ api, prisma }) => {
  const email = uniqueEmail("large-payload");
  const response = await api.post("/auth/register", {
    data: { name: "x".repeat(40_000), email, password: customerPassword }
  });
  expect(response.status()).toBe(413);
  expect(await response.text()).not.toMatch(/stack|node_modules|PrismaClient/i);
  expect(await prisma.user.findUnique({ where: { normalizedEmail: email.toLowerCase() } })).toBeNull();
});

test("X-11 auth DTO exposes only explicit public user fields", async ({ api }) => {
  const { response: registered } = await registerCustomer(api);
  expect(registered.status()).toBe(201);
  const user = (await (await api.get("/auth/me")).json()).user;
  expect(Object.keys(user).sort()).toEqual(["email", "id", "name", "role"]);
  expect(JSON.stringify(user)).not.toMatch(/passwordHash|normalizedEmail|tokenHash|secret/i);
});

test("D-08 administrator mutation records actor and before/after audit data", async ({ api, prisma }) => {
  const email = process.env.DEMO_ADMIN_EMAIL;
  const password = process.env.DEMO_ADMIN_PASSWORD;
  test.skip(!email || !password, "Demo administrator credentials are not configured.");
  const admin = await api.post("/auth/login", { data: { email, password } });
  expect(admin.status()).toBe(200);
  const adminUser = await prisma.user.findUniqueOrThrow({ where: { normalizedEmail: email!.toLowerCase() } });
  const hotelName = `Audit fixture ${randomUUID()}`;
  let hotelId: string | undefined;
  try {
    const created = await api.post("/admin/hotels", {
      data: {
        name: hotelName,
        city: "Bengaluru",
        timezone: "Asia/Kolkata",
        addressText: "Synthetic audit address",
        description: "Synthetic audit fixture",
        ratingDisplay: "4.9",
        amenities: ["Wi-Fi"]
      }
    });
    expect(created.status()).toBe(201);
    hotelId = (await created.json()).hotel.id;
    const entries = await api.get("/admin/audit");
    expect(entries.status()).toBe(200);
    const auditEntry = (await entries.json()).entries.find((entry: { action: string; entityId: string }) => entry.action === "HOTEL_CREATED" && entry.entityId === hotelId);
    expect(auditEntry).toMatchObject({
      actor: { id: adminUser.id, normalizedEmail: adminUser.normalizedEmail },
      afterJson: { id: hotelId, name: hotelName, city: "Bengaluru" }
    });
    const persisted = await prisma.auditLog.findFirst({ where: { action: "HOTEL_CREATED", entityId: hotelId! } });
    expect(persisted?.actorId).toBe(adminUser.id);
    expect(persisted?.afterJson).toMatchObject({ id: hotelId, name: hotelName });
  } finally {
    if (hotelId) await prisma.hotel.deleteMany({ where: { id: hotelId } });
  }
});
