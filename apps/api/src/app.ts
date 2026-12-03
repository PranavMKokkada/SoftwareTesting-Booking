import { createHash, randomBytes } from "node:crypto";
import argon2 from "argon2";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import {
  CancelBodySchema,
  CreateHoldBodySchema,
  CreateHotelBodySchema,
  CreateRoomTypeBodySchema,
  IdempotencyKeySchema,
  LoginBodySchema,
  PayBodySchema,
  RegisterBodySchema,
  SearchQuerySchema,
  UpdateHotelBodySchema,
  UpdateInventoryBodySchema,
  UpdateRoomTypeBodySchema,
  type BookingDto,
  type HotelDetailDto,
  type HotelSearchResultDto,
  type QuoteDto,
  type UserDto
} from "@hotel/contracts";
import { Prisma, PrismaClient, type Booking } from "@prisma/client";
import Fastify, { LogController, type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { z } from "zod";
import {
  cancellationRefundPaise,
  canTransition,
  DomainError,
  hotelDateString,
  parseHotelDate,
  quoteStay,
  stayNights
} from "./domain.js";

const SESSION_COOKIE = "hotel_session";
const IDLE_TTL_MS = 30 * 60_000;
const ABSOLUTE_TTL_MS = 24 * 60 * 60_000;
const HOLD_TTL_MS = 10 * 60_000;
const MAX_SERIALIZABLE_ATTEMPTS = 4;

type Options = {
  prisma?: PrismaClient;
  now?: () => Date;
  appOrigin?: string;
  cookieSecure?: boolean;
  logger?: boolean;
};

class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly statusCode: number,
    readonly fieldErrors?: Record<string, string[]>
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type CommandResponse = { statusCode: number; body: Record<string, unknown> };
type InventoryRow = {
  roomTypeId: string;
  night: Date;
  totalUnits: number;
  heldUnits: number;
  soldUnits: number;
};

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function parse<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of result.error.issues) {
      const field = issue.path.map(String).join(".") || "_root";
      (fieldErrors[field] ??= []).push(issue.message);
    }
    throw new ApiError("VALIDATION_ERROR", "Check the submitted fields.", 400, fieldErrors);
  }
  return result.data;
}

function publicUser(user: { id: string; name: string; normalizedEmail: string; role: "CUSTOMER" | "ADMIN" }): UserDto {
  return { id: user.id, name: user.name, email: user.normalizedEmail, role: user.role };
}

function asQuote(value: Prisma.JsonValue): QuoteDto {
  return value as unknown as QuoteDto;
}

function bookingDto(booking: Booking & {
  roomType: { name: string; hotel: { name: string; city: string } };
}): BookingDto {
  return {
    id: booking.id,
    code: booking.code,
    status: booking.status,
    hotelName: booking.roomType.hotel.name,
    city: booking.roomType.hotel.city,
    roomTypeName: booking.roomType.name,
    checkIn: booking.checkIn.toISOString().slice(0, 10),
    checkOut: booking.checkOut.toISOString().slice(0, 10),
    rooms: booking.rooms,
    guests: booking.guests,
    holdExpiresAt: booking.holdExpiresAt?.toISOString() ?? null,
    confirmedAt: booking.confirmedAt?.toISOString() ?? null,
    quote: asQuote(booking.quoteSnapshot)
  };
}

function jsonInput(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function isPrismaCode(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

function isSerializationConflict(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  return error.code === "P2034" || (error.code === "P2010" && error.meta?.code === "40001");
}

type RateLimitError = {
  statusCode: 403 | 429;
  error: { code: "RATE_LIMITED"; message: string; requestId: string };
};

function isRateLimitError(error: unknown): error is RateLimitError {
  if (typeof error !== "object" || error === null || !("error" in error) || !("statusCode" in error)) return false;
  const body = error.error;
  return (error.statusCode === 403 || error.statusCode === 429) &&
    typeof body === "object" && body !== null &&
    "code" in body && body.code === "RATE_LIMITED" &&
    "message" in body && typeof body.message === "string" &&
    "requestId" in body && typeof body.requestId === "string";
}

async function expireBooking(prisma: PrismaClient, id: string, timestamp: Date): Promise<boolean> {
  for (let attempt = 0; attempt < MAX_SERIALIZABLE_ATTEMPTS; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${id}::uuid FOR UPDATE`;
        const booking = await tx.booking.findUnique({
          where: { id },
          include: { roomType: true, nights: true }
        });
        if (!booking || booking.status !== "HELD" || !booking.holdExpiresAt || booking.holdExpiresAt > timestamp) return false;
        if (!canTransition(booking.status, "EXPIRED")) return false;
        const rows = await tx.$queryRaw<InventoryRow[]>`
          SELECT "roomTypeId", "night", "totalUnits", "heldUnits", "soldUnits"
          FROM "InventoryNight"
          WHERE "roomTypeId" = ${booking.roomTypeId}::uuid AND "night" = ANY(${booking.nights.map((night) => night.night)}::date[])
          ORDER BY "night" ASC FOR UPDATE
        `;
        if (rows.length !== booking.nights.length || rows.some((row) => row.heldUnits < booking.rooms)) {
          throw new Error("Held inventory is inconsistent with its booking.");
        }
        for (const row of rows) {
          await tx.inventoryNight.update({
            where: { roomTypeId_night: { roomTypeId: row.roomTypeId, night: row.night } },
            data: { heldUnits: { decrement: booking.rooms } }
          });
        }
        await tx.booking.update({ where: { id }, data: { status: "EXPIRED", holdExpiresAt: null } });
        return true;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (isSerializationConflict(error)) {
        if (attempt + 1 < MAX_SERIALIZABLE_ATTEMPTS) continue;
        return false;
      }
      throw error;
    }
  }
  return false;
}

function nextDay(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

function idempotencyKey(request: FastifyRequest): string {
  return parse(IdempotencyKeySchema, request.headers["idempotency-key"]);
}

function uuidParam(value: unknown): string {
  return parse(z.string().uuid(), value);
}

function serializeError(error: unknown, requestId: string) {
  if (error instanceof ApiError) {
    return {
      statusCode: error.statusCode,
      body: {
        error: {
          code: error.code,
          message: error.message,
          requestId,
          ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {})
        }
      }
    };
  }
  if (error instanceof DomainError) {
    return {
      statusCode: error.statusCode,
      body: { error: { code: error.code, message: error.message, requestId } }
    };
  }
  if (isRateLimitError(error)) {
    return { statusCode: error.statusCode, body: { error: error.error } };
  }
  const statusCode = typeof error === "object" && error !== null && "statusCode" in error && typeof error.statusCode === "number"
    ? error.statusCode
    : 500;
  if (statusCode >= 400 && statusCode < 500) {
    return {
      statusCode,
      body: {
        error: {
          code: statusCode === 413 ? "PAYLOAD_TOO_LARGE" : "INVALID_REQUEST",
          message: statusCode === 413 ? "The request body is too large." : "The request could not be parsed.",
          requestId
        }
      }
    };
  }
  return {
    statusCode: 500,
    body: { error: { code: "INTERNAL_ERROR", message: "The request could not be completed.", requestId } }
  };
}

export function buildApp(options: Options = {}): FastifyInstance {
  const prisma = options.prisma ?? new PrismaClient();
  const ownsPrisma = !options.prisma;
  const now = options.now ?? (() => new Date());
  const appOrigin = options.appOrigin ?? process.env.APP_ORIGIN ?? "http://localhost:3000";
  const cookieSecure = options.cookieSecure ?? (process.env.NODE_ENV === "production" || process.env.SESSION_COOKIE_SECURE === "true");
  const app = Fastify({
    bodyLimit: 32_768,
    genReqId: (request) => request.headers["x-request-id"]?.toString().slice(0, 100) || randomBytes(12).toString("hex"),
    requestIdHeader: "x-request-id",
    logController: new LogController({ requestIdLogLabel: "requestId" }),
    logger: options.logger === false ? false : {
      redact: ["req.headers.cookie", "req.headers.authorization", "res.headers.set-cookie"]
    }
  });

  void app.register(cookie);
  void app.register(rateLimit, {
    global: false,
    errorResponseBuilder: (request, context) => ({
      statusCode: context.statusCode,
      error: {
        code: "RATE_LIMITED",
        message: `Too many requests. Try again in ${Math.ceil(context.ttl / 1000)} seconds.`,
        requestId: request.id
      }
    })
  });

  app.addHook("onRequest", async (request) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method) && request.headers.origin !== appOrigin) {
      throw new ApiError("CSRF_REJECTED", "The request origin is not allowed.", 403);
    }
  });

  app.setErrorHandler((error, request, reply) => {
    const result = serializeError(error, request.id);
    if (result.statusCode === 500) request.log.error({ err: error }, "API request failed");
    return reply.code(result.statusCode).send(result.body);
  });

  app.setNotFoundHandler((request, reply) => reply.code(404).send({
    error: { code: "NOT_FOUND", message: "The requested resource was not found.", requestId: request.id }
  }));

  app.addHook("onClose", async () => {
    clearInterval(expiryTimer);
    if (ownsPrisma) await prisma.$disconnect();
  });

  const expiryTimer = setInterval(() => {
    void expireDueHolds(prisma, now()).catch((error: unknown) => app.log.error({ err: error }, "Hold expiry failed"));
  }, 5_000);
  expiryTimer.unref();

  function setSessionCookie(reply: FastifyReply, token: string) {
    reply.setCookie(SESSION_COOKIE, token, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: cookieSecure,
      maxAge: ABSOLUTE_TTL_MS / 1000
    });
  }

  function clearSessionCookie(reply: FastifyReply) {
    reply.clearCookie(SESSION_COOKIE, { path: "/", httpOnly: true, sameSite: "lax", secure: cookieSecure });
  }

  async function currentUser(request: FastifyRequest) {
    const token = request.cookies?.[SESSION_COOKIE];
    if (!token) return null;
    const session = await prisma.session.findUnique({
      where: { tokenHash: sha256(token) },
      include: { user: true }
    });
    if (!session || session.revokedAt || session.expiresAt <= now() || session.absoluteExpiresAt <= now()) return null;
    const activeUntil = new Date(Math.min(now().getTime() + IDLE_TTL_MS, session.absoluteExpiresAt.getTime()));
    await prisma.session.update({
      where: { id: session.id },
      data: { lastSeenAt: now(), expiresAt: activeUntil }
    });
    return { user: session.user, session };
  }

  async function requireUser(request: FastifyRequest, requiredRole?: "ADMIN") {
    const result = await currentUser(request);
    if (!result) throw new ApiError("UNAUTHENTICATED", "Sign in to continue.", 401);
    if (requiredRole && result.user.role !== requiredRole) throw new ApiError("FORBIDDEN", "You are not allowed to perform this action.", 403);
    return result.user;
  }

  async function createSession(tx: Prisma.TransactionClient, userId: string, timestamp: Date) {
    const token = randomBytes(32).toString("base64url");
    await tx.session.create({
      data: {
        userId,
        tokenHash: sha256(token),
        lastSeenAt: timestamp,
        expiresAt: new Date(Math.min(timestamp.getTime() + IDLE_TTL_MS, timestamp.getTime() + ABSOLUTE_TTL_MS)),
        absoluteExpiresAt: new Date(timestamp.getTime() + ABSOLUTE_TTL_MS)
      }
    });
    return token;
  }

  async function runIdempotent(
    userId: string,
    scope: string,
    key: string,
    payload: unknown,
    operation: (tx: Prisma.TransactionClient) => Promise<CommandResponse>
  ): Promise<CommandResponse> {
    const requestHash = sha256(JSON.stringify(payload));
    const unique = { scope_userId_key: { scope, userId, key } };
    for (let attempt = 0; attempt < MAX_SERIALIZABLE_ATTEMPTS; attempt += 1) {
      try {
        return await prisma.$transaction(async (tx) => {
          const existing = await tx.idempotencyRecord.findUnique({ where: unique });
          if (existing) {
            if (existing.requestHash !== requestHash) throw new ApiError("IDEMPOTENCY_CONFLICT", "This key was already used with a different request.", 409);
            if (!existing.response || !existing.statusCode) throw new ApiError("IDEMPOTENCY_IN_PROGRESS", "The matching request is still being processed.", 409);
            return { statusCode: existing.statusCode, body: existing.response as Record<string, unknown> };
          }
          await tx.idempotencyRecord.create({ data: { scope, userId, key, requestHash } });
          const result = await operation(tx);
          await tx.idempotencyRecord.update({
            where: unique,
            data: { response: jsonInput(result.body), statusCode: result.statusCode }
          });
          return result;
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (isPrismaCode(error, "P2002")) {
          const existing = await prisma.idempotencyRecord.findUnique({ where: unique });
          if (existing) {
            if (existing.requestHash !== requestHash) throw new ApiError("IDEMPOTENCY_CONFLICT", "This key was already used with a different request.", 409);
            if (existing.response && existing.statusCode) return { statusCode: existing.statusCode, body: existing.response as Record<string, unknown> };
          }
        }
        if (isSerializationConflict(error)) {
          if (attempt + 1 < MAX_SERIALIZABLE_ATTEMPTS) continue;
          throw new ApiError("TRANSACTION_RETRY_EXHAUSTED", "The reservation could not be completed. Please retry with the same key.", 409);
        }
        throw error;
      }
    }
    throw new ApiError("TRANSACTION_RETRY_EXHAUSTED", "The reservation could not be completed. Please retry with the same key.", 409);
  }

  async function inventoryRows(
    tx: Prisma.TransactionClient,
    roomTypeId: string,
    nights: Date[],
    initialUnits: number,
    lock: boolean
  ): Promise<InventoryRow[]> {
    if (lock) {
      await tx.inventoryNight.createMany({
        data: nights.map((night) => ({ roomTypeId, night, totalUnits: initialUnits })),
        skipDuplicates: true
      });
      return tx.$queryRaw<InventoryRow[]>`
        SELECT "roomTypeId", "night", "totalUnits", "heldUnits", "soldUnits"
        FROM "InventoryNight"
        WHERE "roomTypeId" = ${roomTypeId}::uuid AND "night" = ANY(${nights}::date[])
        ORDER BY "night" ASC
        FOR UPDATE
      `;
    }
    return tx.inventoryNight.findMany({ where: { roomTypeId, night: { in: nights } }, orderBy: { night: "asc" } });
  }

  async function availability(
    roomTypes: Array<{ id: string; initialInventoryUnits: number }>,
    nights: Date[]
  ) {
    if (roomTypes.length === 0) return new Map<string, { availableUnits: number; nights: Array<Record<string, number | string>> }>();
    const rows = await prisma.inventoryNight.findMany({
      where: { roomTypeId: { in: roomTypes.map((roomType) => roomType.id) }, night: { in: nights } }
    });
    const byKey = new Map(rows.map((row) => [`${row.roomTypeId}:${row.night.toISOString().slice(0, 10)}`, row]));
    const result = new Map<string, { availableUnits: number; nights: Array<Record<string, number | string>> }>();
    for (const roomType of roomTypes) {
      const perNight = nights.map((night) => {
        const date = night.toISOString().slice(0, 10);
        const row = byKey.get(`${roomType.id}:${date}`);
        const totalUnits = row?.totalUnits ?? roomType.initialInventoryUnits;
        const heldUnits = row?.heldUnits ?? 0;
        const soldUnits = row?.soldUnits ?? 0;
        return { date, totalUnits, heldUnits, soldUnits, availableUnits: totalUnits - heldUnits - soldUnits };
      });
      result.set(roomType.id, { availableUnits: Math.min(...perNight.map((entry) => entry.availableUnits)), nights: perNight });
    }
    return result;
  }

  async function lockBooking(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${id}::uuid FOR UPDATE`;
    return tx.booking.findUnique({
      where: { id },
      include: { roomType: { include: { hotel: true } }, nights: true }
    });
  }

  async function expireOne(id: string, timestamp: Date): Promise<boolean> {
    return expireBooking(prisma, id, timestamp);
  }

  app.get("/health/live", async () => ({ status: "ok" }));
  app.get("/health/ready", async (_request, reply) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return { status: "ready" };
    } catch {
      return reply.code(503).send({
        error: { code: "DATABASE_UNAVAILABLE", message: "The database is not ready.", requestId: reply.request.id }
      });
    }
  });

  app.register(async (api) => {
    api.post("/auth/register", async (request, reply) => {
      const body = parse(RegisterBodySchema, request.body);
      const timestamp = now();
      const email = body.email.toLowerCase();
      const passwordHash = await argon2.hash(body.password, { type: argon2.argon2id });
      try {
        const result = await prisma.$transaction(async (tx) => {
          const user = await tx.user.create({
            data: { name: body.name, normalizedEmail: email, passwordHash, role: "CUSTOMER" }
          });
          const token = await createSession(tx, user.id, timestamp);
          return { user, token };
        });
        setSessionCookie(reply, result.token);
        return reply.code(201).send({ user: publicUser(result.user) });
      } catch (error) {
        if (isPrismaCode(error, "P2002")) throw new ApiError("EMAIL_EXISTS", "An account with this email already exists.", 409);
        throw error;
      }
    });

    api.post("/auth/login", {
      config: {
        rateLimit: {
          max: 5,
          timeWindow: "1 minute",
          keyGenerator: (request: FastifyRequest) => {
            const email = typeof request.body === "object" && request.body && "email" in request.body && typeof request.body.email === "string"
              ? request.body.email.toLowerCase().slice(0, 254)
              : "invalid";
            return `${request.ip}:${email}`;
          }
        }
      }
    }, async (request, reply) => {
      const body = parse(LoginBodySchema, request.body);
      const user = await prisma.user.findUnique({ where: { normalizedEmail: body.email.toLowerCase() } });
      const valid = user ? await argon2.verify(user.passwordHash, body.password).catch(() => false) : false;
      if (!user || !valid) throw new ApiError("INVALID_CREDENTIALS", "Email or password is incorrect.", 401);

      const previousToken = request.cookies?.[SESSION_COOKIE];
      const timestamp = now();
      const token = await prisma.$transaction(async (tx) => {
        if (previousToken) {
          await tx.session.updateMany({
            where: { tokenHash: sha256(previousToken), revokedAt: null },
            data: { revokedAt: timestamp }
          });
        }
        return createSession(tx, user.id, timestamp);
      });
      setSessionCookie(reply, token);
      return reply.send({ user: publicUser(user) });
    });

    api.post("/auth/logout", async (request, reply) => {
      const token = request.cookies?.[SESSION_COOKIE];
      if (token) await prisma.session.updateMany({ where: { tokenHash: sha256(token), revokedAt: null }, data: { revokedAt: now() } });
      clearSessionCookie(reply);
      return reply.send({ ok: true });
    });

    api.get("/auth/me", async (request) => {
      const user = await requireUser(request);
      return { user: publicUser(user) };
    });

    api.get("/hotels", async (request) => {
      const query = parse(SearchQuerySchema, request.query);
      const nights = stayNights(query.checkIn, query.checkOut, now());
      if (query.page > 10_000) throw new ApiError("INVALID_PAGE", "Page number is too large.", 400);
      if (query.minPricePaise !== undefined && query.maxPricePaise !== undefined && query.minPricePaise > query.maxPricePaise) {
        throw new ApiError("INVALID_PRICE_RANGE", "Minimum price must not exceed maximum price.", 400);
      }
      const roomTypes = await prisma.roomType.findMany({
        where: {
          active: true,
          maxGuests: { gte: Math.ceil(query.guests / query.rooms) },
          nightlyRatePaise: {
            ...(query.minPricePaise === undefined ? {} : { gte: query.minPricePaise }),
            ...(query.maxPricePaise === undefined ? {} : { lte: query.maxPricePaise })
          },
          hotel: {
            active: true,
            ...(query.city ? { city: { contains: query.city, mode: "insensitive" } } : {})
          }
        },
        include: { hotel: true }
      });
      const stock = await availability(roomTypes, nights);
      const results: HotelSearchResultDto[] = roomTypes.flatMap((roomType) => {
        const availableUnits = stock.get(roomType.id)?.availableUnits ?? 0;
        if (availableUnits < query.rooms) return [];
        return [{
          hotelId: roomType.hotel.id,
          hotelName: roomType.hotel.name,
          city: roomType.hotel.city,
          description: roomType.hotel.description,
          ratingDisplay: roomType.hotel.ratingDisplay,
          amenities: roomType.hotel.amenities,
          roomTypeId: roomType.id,
          roomTypeName: roomType.name,
          maxGuests: roomType.maxGuests,
          nightlyRatePaise: roomType.nightlyRatePaise,
          availableUnits
        }];
      });
      results.sort((a, b) => {
        const primary = query.sort === "price_desc" ? b.nightlyRatePaise - a.nightlyRatePaise
          : query.sort === "rating_desc" ? Number(b.ratingDisplay) - Number(a.ratingDisplay)
            : a.nightlyRatePaise - b.nightlyRatePaise;
        return primary || a.hotelId.localeCompare(b.hotelId) || a.roomTypeId.localeCompare(b.roomTypeId);
      });
      const offset = (query.page - 1) * query.pageSize;
      return {
        results: results.slice(offset, offset + query.pageSize),
        page: query.page,
        pageSize: query.pageSize,
        total: results.length
      };
    });

    api.get<{ Params: { id: string } }>("/hotels/:id", async (request) => {
      const id = uuidParam(request.params.id);
      const hotel = await prisma.hotel.findFirst({
        where: { id, active: true },
        include: { roomTypes: { where: { active: true }, orderBy: { nightlyRatePaise: "asc" } } }
      });
      if (!hotel) throw new ApiError("HOTEL_NOT_FOUND", "This hotel could not be found.", 404);
      const dto: HotelDetailDto = {
        id: hotel.id,
        name: hotel.name,
        city: hotel.city,
        addressText: hotel.addressText,
        description: hotel.description,
        ratingDisplay: hotel.ratingDisplay,
        amenities: hotel.amenities,
        roomTypes: hotel.roomTypes.map(({ id, name, maxGuests, nightlyRatePaise, amenities }) => ({
          id, name, maxGuests, nightlyRatePaise, amenities
        }))
      };
      return { hotel: dto };
    });

    api.get("/availability", async (request) => {
      const query = parse(z.object({
        roomTypeId: z.string().uuid(),
        checkIn: z.string(),
        checkOut: z.string(),
        rooms: z.coerce.number().int().min(1).max(3)
      }).strict(), request.query);
      const nights = stayNights(query.checkIn, query.checkOut, now());
      const roomType = await prisma.roomType.findFirst({
        where: { id: query.roomTypeId, active: true, hotel: { active: true } },
        select: { id: true, initialInventoryUnits: true }
      });
      if (!roomType) throw new ApiError("ROOM_TYPE_NOT_FOUND", "This room type could not be found.", 404);
      const stock = (await availability([roomType], nights)).get(roomType.id)!;
      return { available: stock.availableUnits >= query.rooms, nights: stock.nights };
    });

    api.post("/bookings/holds", async (request, reply) => {
      const user = await requireUser(request);
      const body = parse(CreateHoldBodySchema, request.body);
      const roomTypeId = uuidParam(body.roomTypeId);
      const key = idempotencyKey(request);
      const response = await runIdempotent(user.id, "POST:/bookings/holds", key, body, async (tx) => {
        const roomType = await tx.roomType.findFirst({
          where: { id: roomTypeId, active: true, hotel: { active: true } },
          include: { hotel: true }
        });
        if (!roomType) throw new ApiError("ROOM_TYPE_NOT_FOUND", "This room type could not be found.", 404);
        if (body.guests > roomType.maxGuests * body.rooms) throw new ApiError("OCCUPANCY_EXCEEDED", "The selected rooms do not fit this party size.", 400, { guests: ["Reduce guests or choose more rooms."] });
        const timestamp = now();
        const nights = stayNights(body.checkIn, body.checkOut, timestamp);
        const inventory = await inventoryRows(tx, roomType.id, nights, roomType.initialInventoryUnits, true);
        if (inventory.length !== nights.length) throw new Error("The inventory ledger is incomplete for this stay.");
        if (inventory.some((row) => row.totalUnits - row.heldUnits - row.soldUnits < body.rooms)) {
          throw new ApiError("ROOMS_UNAVAILABLE", "The selected room type is no longer available for every night.", 409);
        }
        for (const row of inventory) {
          await tx.inventoryNight.update({
            where: { roomTypeId_night: { roomTypeId: row.roomTypeId, night: row.night } },
            data: { heldUnits: { increment: body.rooms } }
          });
        }
        const quote = quoteStay(nights.map(() => roomType.nightlyRatePaise), body.rooms, body.couponCode);
        const holdExpiresAt = new Date(timestamp.getTime() + HOLD_TTL_MS);
        const booking = await tx.booking.create({
          data: {
            code: `SW-${randomBytes(5).toString("hex").toUpperCase()}`,
            userId: user.id,
            roomTypeId: roomType.id,
            checkIn: nights[0]!,
            checkOut: new Date(nights[nights.length - 1]!.getTime() + 86_400_000),
            rooms: body.rooms,
            guests: body.guests,
            status: "HELD",
            quoteSnapshot: jsonInput(quote),
            holdExpiresAt,
            nights: {
              create: nights.map((night) => ({ night, units: body.rooms, nightlyRatePaise: roomType.nightlyRatePaise }))
            }
          },
          include: { roomType: { include: { hotel: true } } }
        });
        return { statusCode: 201, body: { booking: bookingDto(booking) } };
      });
      return reply.code(response.statusCode).send(response.body);
    });

    api.post<{ Params: { id: string } }>("/bookings/:id/pay", async (request, reply) => {
      const user = await requireUser(request);
      const body = parse(PayBodySchema, request.body);
      const key = idempotencyKey(request);
      const bookingId = uuidParam(request.params.id);
      const belongsToUser = await prisma.booking.findFirst({ where: { id: bookingId, userId: user.id }, select: { id: true } });
      if (!belongsToUser) throw new ApiError("BOOKING_NOT_FOUND", "This booking could not be found.", 404);
      await expireOne(bookingId, now());
      const response = await runIdempotent(user.id, `POST:/bookings/${bookingId}/pay`, key, body, async (tx) => {
        const booking = await lockBooking(tx, bookingId);
        if (!booking || booking.userId !== user.id) throw new ApiError("BOOKING_NOT_FOUND", "This booking could not be found.", 404);
        if (booking.status !== "HELD" || !booking.holdExpiresAt || booking.holdExpiresAt <= now()) {
          throw new ApiError("INVALID_BOOKING_STATE", "This hold is no longer available for payment.", 409);
        }
        const quote = asQuote(booking.quoteSnapshot);
        const payments = await tx.mockPayment.count({ where: { bookingId: booking.id, kind: "PAYMENT" } });
        const paymentStatus = body.outcome === "SUCCESS" ? "SUCCEEDED" : body.outcome === "DECLINE" ? "DECLINED" : "TIMED_OUT";
        await tx.mockPayment.create({
          data: {
            bookingId: booking.id,
            kind: "PAYMENT",
            outcome: body.outcome,
            status: paymentStatus,
            amountPaise: quote.totalPaise,
            attempt: payments + 1,
            eventId: `${booking.id}:${key}`
          }
        });
        if (body.outcome !== "SUCCESS") {
          const responseBody = {
            booking: bookingDto(booking),
            error: { code: body.outcome === "DECLINE" ? "PAYMENT_DECLINED" : "PAYMENT_TIMEOUT", message: body.outcome === "DECLINE" ? "The simulated payment was declined." : "The simulated payment timed out.", requestId: request.id }
          };
          return { statusCode: body.outcome === "DECLINE" ? 402 : 504, body: responseBody };
        }
        if (!canTransition(booking.status, "CONFIRMED")) throw new ApiError("INVALID_BOOKING_STATE", "This booking cannot be confirmed.", 409);
        const inventory = await inventoryRows(tx, booking.roomTypeId, booking.nights.map((night) => night.night), booking.roomType.initialInventoryUnits, true);
        if (inventory.length !== booking.nights.length || inventory.some((row) => row.heldUnits < booking.rooms)) {
          throw new Error("Held inventory is inconsistent with its booking.");
        }
        for (const row of inventory) {
          await tx.inventoryNight.update({
            where: { roomTypeId_night: { roomTypeId: row.roomTypeId, night: row.night } },
            data: { heldUnits: { decrement: booking.rooms }, soldUnits: { increment: booking.rooms } }
          });
        }
        const confirmed = await tx.booking.update({
          where: { id: booking.id },
          data: { status: "CONFIRMED", confirmedAt: now(), holdExpiresAt: null },
          include: { roomType: { include: { hotel: true } } }
        });
        return { statusCode: 200, body: { booking: bookingDto(confirmed) } };
      });
      return reply.code(response.statusCode).send(response.body);
    });

    api.get("/bookings", async (request) => {
      const user = await requireUser(request);
      const bookings = await prisma.booking.findMany({
        where: { userId: user.id },
        include: { roomType: { include: { hotel: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }]
      });
      return { bookings: bookings.map(bookingDto) };
    });

    api.get<{ Params: { id: string } }>("/bookings/:id", async (request) => {
      const user = await requireUser(request);
      const booking = await prisma.booking.findFirst({
        where: { id: uuidParam(request.params.id), userId: user.id },
        include: { roomType: { include: { hotel: true } } }
      });
      if (!booking) throw new ApiError("BOOKING_NOT_FOUND", "This booking could not be found.", 404);
      return { booking: bookingDto(booking) };
    });

    api.post<{ Params: { id: string } }>("/bookings/:id/cancel", async (request, reply) => {
      const user = await requireUser(request);
      const body = parse(CancelBodySchema, request.body ?? {});
      const key = idempotencyKey(request);
      const bookingId = uuidParam(request.params.id);
      const response = await runIdempotent(user.id, `POST:/bookings/${bookingId}/cancel`, key, body, async (tx) => {
        const booking = await lockBooking(tx, bookingId);
        if (!booking || booking.userId !== user.id) throw new ApiError("BOOKING_NOT_FOUND", "This booking could not be found.", 404);
        if (booking.status !== "CONFIRMED" || !canTransition(booking.status, "CANCELLED")) {
          throw new ApiError("INVALID_BOOKING_STATE", "Only confirmed bookings can be cancelled.", 409);
        }
        const quote = asQuote(booking.quoteSnapshot);
        const refundPaise = cancellationRefundPaise(booking.checkIn.toISOString().slice(0, 10), now(), quote.totalPaise);
        const inventory = await inventoryRows(tx, booking.roomTypeId, booking.nights.map((night) => night.night), booking.roomType.initialInventoryUnits, true);
        if (inventory.length !== booking.nights.length || inventory.some((row) => row.soldUnits < booking.rooms)) {
          throw new Error("Sold inventory is inconsistent with its booking.");
        }
        for (const row of inventory) {
          await tx.inventoryNight.update({
            where: { roomTypeId_night: { roomTypeId: row.roomTypeId, night: row.night } },
            data: { soldUnits: { decrement: booking.rooms } }
          });
        }
        const cancelled = await tx.booking.update({
          where: { id: booking.id },
          data: { status: "CANCELLED", cancelledAt: now(), refundPaise, cancellationReason: body.reason ?? null },
          include: { roomType: { include: { hotel: true } } }
        });
        if (refundPaise > 0) {
          const attempt = await tx.mockPayment.count({ where: { bookingId: booking.id, kind: "REFUND" } });
          await tx.mockPayment.create({
            data: {
              bookingId: booking.id,
              kind: "REFUND",
              outcome: "SUCCESS",
              status: "SUCCEEDED",
              amountPaise: refundPaise,
              attempt: attempt + 1,
              eventId: `${booking.id}:${key}:refund`
            }
          });
        }
        return { statusCode: 200, body: { booking: bookingDto(cancelled), refund: { amountPaise: refundPaise } } };
      });
      return reply.code(response.statusCode).send(response.body);
    });

    api.get("/admin/hotels", async (request) => {
      await requireUser(request, "ADMIN");
      return {
        hotels: await prisma.hotel.findMany({
          include: { roomTypes: { orderBy: { name: "asc" } } },
          orderBy: [{ city: "asc" }, { name: "asc" }]
        })
      };
    });

    api.post("/admin/hotels", async (request, reply) => {
      const actor = await requireUser(request, "ADMIN");
      const body = parse(CreateHotelBodySchema, request.body);
      const hotel = await prisma.$transaction(async (tx) => {
        const created = await tx.hotel.create({ data: body });
        await tx.auditLog.create({
          data: { actorId: actor.id, action: "HOTEL_CREATED", entityId: created.id, afterJson: jsonInput(created), requestId: request.id }
        });
        return created;
      });
      return reply.code(201).send({ hotel });
    });

    api.patch<{ Params: { id: string } }>("/admin/hotels/:id", async (request) => {
      const actor = await requireUser(request, "ADMIN");
      const body = parse(UpdateHotelBodySchema, request.body);
      if (Object.keys(body).length === 0) throw new ApiError("VALIDATION_ERROR", "Provide at least one hotel field to update.", 400);
      return prisma.$transaction(async (tx) => {
        const before = await tx.hotel.findUnique({ where: { id: uuidParam(request.params.id) } });
        if (!before) throw new ApiError("HOTEL_NOT_FOUND", "This hotel could not be found.", 404);
        const update: Prisma.HotelUpdateInput = {};
        if (body.name !== undefined) update.name = body.name;
        if (body.city !== undefined) update.city = body.city;
        if (body.timezone !== undefined) update.timezone = body.timezone;
        if (body.addressText !== undefined) update.addressText = body.addressText;
        if (body.description !== undefined) update.description = body.description;
        if (body.ratingDisplay !== undefined) update.ratingDisplay = body.ratingDisplay;
        if (body.amenities !== undefined) update.amenities = body.amenities;
        if (body.active !== undefined) update.active = body.active;
        const hotel = await tx.hotel.update({ where: { id: before.id }, data: update });
        await tx.auditLog.create({
          data: { actorId: actor.id, action: "HOTEL_UPDATED", entityId: hotel.id, beforeJson: jsonInput(before), afterJson: jsonInput(hotel), requestId: request.id }
        });
        return { hotel };
      });
    });

    api.post("/admin/room-types", async (request, reply) => {
      const actor = await requireUser(request, "ADMIN");
      const body = parse(CreateRoomTypeBodySchema, request.body);
      const timestamp = now();
      const today = parseHotelDate(hotelDateString(timestamp));
      const inventoryNights = Array.from({ length: 180 }, (_, index) => nextDay(today, index));
      const roomType = await prisma.$transaction(async (tx) => {
        const hotel = await tx.hotel.findUnique({ where: { id: uuidParam(body.hotelId) } });
        if (!hotel) throw new ApiError("HOTEL_NOT_FOUND", "This hotel could not be found.", 404);
        const created = await tx.roomType.create({
          data: {
            hotelId: hotel.id,
            name: body.name,
            maxGuests: body.maxGuests,
            nightlyRatePaise: body.nightlyRatePaise,
            initialInventoryUnits: body.initialInventoryUnits,
            amenities: body.amenities
          }
        });
        await tx.inventoryNight.createMany({
          data: inventoryNights.map((night) => ({ roomTypeId: created.id, night, totalUnits: body.initialInventoryUnits })),
          skipDuplicates: true
        });
        await tx.auditLog.create({
          data: { actorId: actor.id, action: "ROOM_TYPE_CREATED", entityId: created.id, afterJson: jsonInput(created), requestId: request.id }
        });
        return created;
      });
      return reply.code(201).send({ roomType });
    });

    api.patch<{ Params: { id: string } }>("/admin/room-types/:id", async (request) => {
      const actor = await requireUser(request, "ADMIN");
      const body = parse(UpdateRoomTypeBodySchema, request.body);
      if (Object.keys(body).length === 0) throw new ApiError("VALIDATION_ERROR", "Provide at least one room type field to update.", 400);
      return prisma.$transaction(async (tx) => {
        const before = await tx.roomType.findUnique({ where: { id: uuidParam(request.params.id) } });
        if (!before) throw new ApiError("ROOM_TYPE_NOT_FOUND", "This room type could not be found.", 404);
        const update: Prisma.RoomTypeUpdateInput = {};
        if (body.name !== undefined) update.name = body.name;
        if (body.maxGuests !== undefined) update.maxGuests = body.maxGuests;
        if (body.nightlyRatePaise !== undefined) update.nightlyRatePaise = body.nightlyRatePaise;
        if (body.amenities !== undefined) update.amenities = body.amenities;
        if (body.active !== undefined) update.active = body.active;
        const roomType = await tx.roomType.update({ where: { id: before.id }, data: update });
        await tx.auditLog.create({
          data: { actorId: actor.id, action: "ROOM_TYPE_UPDATED", entityId: roomType.id, beforeJson: jsonInput(before), afterJson: jsonInput(roomType), requestId: request.id }
        });
        return { roomType };
      });
    });

    api.patch<{ Params: { roomTypeId: string; date: string } }>("/admin/inventory/:roomTypeId/:date", async (request) => {
      const actor = await requireUser(request, "ADMIN");
      const { totalUnits } = parse(UpdateInventoryBodySchema, request.body);
      const roomTypeId = uuidParam(request.params.roomTypeId);
      const night = parseHotelDate(request.params.date);
      const today = parseHotelDate(hotelDateString(now()));
      if (night < today) throw new ApiError("PAST_INVENTORY_IMMUTABLE", "Past-night inventory cannot be changed.", 409);
      return prisma.$transaction(async (tx) => {
        const roomType = await tx.roomType.findUnique({ where: { id: roomTypeId } });
        if (!roomType) throw new ApiError("ROOM_TYPE_NOT_FOUND", "This room type could not be found.", 404);
        await tx.inventoryNight.createMany({
          data: [{ roomTypeId: roomType.id, night, totalUnits: roomType.initialInventoryUnits }],
          skipDuplicates: true
        });
        const rows = await tx.$queryRaw<InventoryRow[]>`
          SELECT "roomTypeId", "night", "totalUnits", "heldUnits", "soldUnits"
          FROM "InventoryNight" WHERE "roomTypeId" = ${roomType.id}::uuid AND "night" = ${night}::date FOR UPDATE
        `;
        const row = rows[0];
        if (!row) throw new Error("Inventory row could not be created.");
        if (totalUnits < row.heldUnits + row.soldUnits) throw new ApiError("CAPACITY_BELOW_COMMITMENTS", "Capacity cannot be lower than held plus sold rooms.", 409);
        const before = row;
        const inventory = await tx.inventoryNight.update({
          where: { roomTypeId_night: { roomTypeId: roomType.id, night } },
          data: { totalUnits }
        });
        await tx.auditLog.create({
          data: { actorId: actor.id, action: "INVENTORY_UPDATED", entityId: `${roomType.id}:${request.params.date}`, beforeJson: jsonInput(before), afterJson: jsonInput(inventory), requestId: request.id }
        });
        return { inventory };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    });

    api.get("/admin/bookings", async (request) => {
      await requireUser(request, "ADMIN");
      const bookings = await prisma.booking.findMany({
        include: { roomType: { include: { hotel: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }]
      });
      return {
        bookings: bookings.map(bookingDto)
      };
    });

    api.get("/admin/audit", async (request) => {
      await requireUser(request, "ADMIN");
      return {
        entries: await prisma.auditLog.findMany({
          include: { actor: { select: { id: true, name: true, normalizedEmail: true } } },
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          take: 200
        })
      };
    });
  }, { prefix: "/api/v1" });

  return app;
}

export async function expireDueHolds(prisma: PrismaClient, now = new Date()): Promise<number> {
  const candidates = await prisma.booking.findMany({
    where: { status: "HELD", holdExpiresAt: { lte: now } },
    select: { id: true },
    orderBy: [{ holdExpiresAt: "asc" }, { id: "asc" }],
    take: 500
  });
  let expired = 0;
  for (const { id } of candidates) {
    if (await expireBooking(prisma, id, now)) expired += 1;
  }
  return expired;
}
