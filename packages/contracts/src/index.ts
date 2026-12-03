import { z } from "zod";

export const RoleSchema = z.enum(["CUSTOMER", "ADMIN"]);
export const BookingStatusSchema = z.enum(["HELD", "CONFIRMED", "EXPIRED", "CANCELLED"]);
export const PaymentOutcomeSchema = z.enum(["SUCCESS", "DECLINE", "TIMEOUT"]);
export const DateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const RegisterBodySchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128)
}).strict();

export const LoginBodySchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128)
}).strict();

export const SearchQuerySchema = z.object({
  city: z.string().trim().max(80).optional(),
  checkIn: DateStringSchema,
  checkOut: DateStringSchema,
  guests: z.coerce.number().int().min(1).max(24),
  rooms: z.coerce.number().int().min(1).max(3),
  minPricePaise: z.coerce.number().int().nonnegative().optional(),
  maxPricePaise: z.coerce.number().int().nonnegative().optional(),
  sort: z.enum(["price_asc", "price_desc", "rating_desc"]).default("price_asc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
}).strict();

export const CreateHoldBodySchema = z.object({
  roomTypeId: z.string().uuid(),
  checkIn: DateStringSchema,
  checkOut: DateStringSchema,
  rooms: z.number().int().min(1).max(3),
  guests: z.number().int().min(1).max(24),
  couponCode: z.string().trim().max(32).optional()
}).strict();

export const PayBodySchema = z.object({ outcome: PaymentOutcomeSchema }).strict();
export const CancelBodySchema = z.object({ reason: z.string().trim().max(300).optional() }).strict();
export const IdempotencyKeySchema = z.string().min(8).max(128);
export const CreateHotelBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  city: z.string().trim().min(1).max(80),
  timezone: z.literal("Asia/Kolkata"),
  addressText: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(1000),
  ratingDisplay: z.string().trim().min(1).max(16),
  amenities: z.array(z.string().trim().min(1).max(40)).max(20)
}).strict();

export const UpdateHotelBodySchema = CreateHotelBodySchema.partial().extend({ active: z.boolean().optional() }).strict();
export const CreateRoomTypeBodySchema = z.object({
  hotelId: z.string().uuid(),
  name: z.string().trim().min(1).max(100),
  maxGuests: z.number().int().min(1).max(24),
  nightlyRatePaise: z.number().int().positive().max(100_000_000),
  amenities: z.array(z.string().trim().min(1).max(40)).max(20),
  initialInventoryUnits: z.number().int().min(0).max(100)
}).strict();

export const UpdateRoomTypeBodySchema = CreateRoomTypeBodySchema.omit({ hotelId: true, initialInventoryUnits: true }).partial().extend({ active: z.boolean().optional() }).strict();
export const UpdateInventoryBodySchema = z.object({ totalUnits: z.number().int().min(0).max(100) }).strict();

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: "CUSTOMER" | "ADMIN";
}

export interface QuoteDto {
  currency: "INR";
  nightlyRatesPaise: number[];
  subtotalPaise: number;
  discountPaise: number;
  serviceFeePaise: number;
  totalPaise: number;
  couponCode: string | null;
}

export interface BookingDto {
  id: string;
  code: string;
  status: "HELD" | "CONFIRMED" | "EXPIRED" | "CANCELLED";
  hotelName: string;
  city: string;
  roomTypeName: string;
  checkIn: string;
  checkOut: string;
  rooms: number;
  guests: number;
  holdExpiresAt: string | null;
  confirmedAt: string | null;
  quote: QuoteDto;
}

export interface HotelSearchResultDto {
  hotelId: string;
  hotelName: string;
  city: string;
  description: string;
  ratingDisplay: string;
  amenities: string[];
  roomTypeId: string;
  roomTypeName: string;
  maxGuests: number;
  nightlyRatePaise: number;
  availableUnits: number;
}

export interface HotelDetailDto {
  id: string;
  name: string;
  city: string;
  addressText: string;
  description: string;
  ratingDisplay: string;
  amenities: string[];
  roomTypes: Array<{
    id: string;
    name: string;
    maxGuests: number;
    nightlyRatePaise: number;
    amenities: string[];
  }>;
}

export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string(),
    fieldErrors: z.record(z.string(), z.array(z.string())).optional()
  })
});

export type Role = z.infer<typeof RoleSchema>;
export type BookingStatus = z.infer<typeof BookingStatusSchema>;
export type PaymentOutcome = z.infer<typeof PaymentOutcomeSchema>;
export type RegisterBody = z.infer<typeof RegisterBodySchema>;
export type LoginBody = z.infer<typeof LoginBodySchema>;
export type SearchQuery = z.infer<typeof SearchQuerySchema>;
export type CreateHoldBody = z.infer<typeof CreateHoldBodySchema>;
export type CreateHotelBody = z.infer<typeof CreateHotelBodySchema>;
export type UpdateHotelBody = z.infer<typeof UpdateHotelBodySchema>;
export type CreateRoomTypeBody = z.infer<typeof CreateRoomTypeBodySchema>;
export type UpdateRoomTypeBody = z.infer<typeof UpdateRoomTypeBodySchema>;
export type UpdateInventoryBody = z.infer<typeof UpdateInventoryBodySchema>;
