"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { BookingDto } from "@hotel/contracts";
import { apiFetch, formatDate } from "@/lib/api";
import { BookingReceipt } from "@/components/BookingReceipt";

export function BookingConfirmation({ bookingId }: { bookingId: string }) {
  const [booking, setBooking] = useState<BookingDto | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<{ booking: BookingDto }>(`/bookings/${encodeURIComponent(bookingId)}`, { signal: controller.signal })
      .then((result) => setBooking(result.booking))
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setError(reason instanceof Error ? reason.message : "The booking could not be loaded.");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [bookingId]);

  if (loading) return <div className="page-width loading-panel" role="status">Loading booking details…</div>;
  if (error || !booking) return <div className="page-width error-page"><p className="eyebrow">Booking</p><h1>We couldn’t find this booking.</h1><p role="alert">{error || "The booking may have been removed."}</p><Link className="button button-dark" href="/my-bookings">My bookings</Link></div>;
  const nights = Math.max(0, Math.round((new Date(`${booking.checkOut}T12:00:00`).getTime() - new Date(`${booking.checkIn}T12:00:00`).getTime()) / 86_400_000));
  const isConfirmed = booking.status === "CONFIRMED";

  return <div className="page-width confirmation-page"><div className={`confirmation-mark${isConfirmed ? "" : " confirmation-mark-muted"}`} aria-hidden="true">{isConfirmed ? "✓" : "!"}</div><p className="eyebrow">{isConfirmed ? "You're all set" : "Booking status"}</p><h1>{isConfirmed ? "Your stay is confirmed." : `This booking is ${booking.status.toLowerCase()}.`}</h1><p className="confirmation-lead">{isConfirmed ? "Your plans are in place. Keep this reference handy." : "You can check availability again to make a new booking."}</p>
    <div className="confirmation-grid"><section className="confirmation-summary"><div className="summary-topline"><span>Booking reference</span><strong>{booking.code}</strong></div><h2>{booking.hotelName}</h2><p>{booking.roomTypeName} · {booking.city}</p><div className="confirmation-dates"><div><span>Check-in</span><strong>{formatDate(booking.checkIn)}</strong></div><div><span>Check-out</span><strong>{formatDate(booking.checkOut)}</strong></div></div><p>{booking.rooms} {booking.rooms === 1 ? "room" : "rooms"} · {booking.guests} {booking.guests === 1 ? "guest" : "guests"}</p><div className="button-row"><Link className="button button-search" href="/my-bookings">View my bookings</Link><Link className="button button-outline" href="/search">Find another stay</Link></div></section><BookingReceipt quote={booking.quote} rooms={booking.rooms} nights={nights} /></div>
  </div>;
}
