"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { BookingDto, PaymentOutcome } from "@hotel/contracts";
import { ApiError, apiFetch, formatDate, idempotencyKey } from "@/lib/api";
import { BookingReceipt } from "@/components/BookingReceipt";

const outcomes: Array<{ value: PaymentOutcome; label: string }> = [
  { value: "SUCCESS", label: "Simulate success" },
  { value: "DECLINE", label: "Simulate decline" },
  { value: "TIMEOUT", label: "Simulate timeout" }
];

export function HoldCheckout({ holdId }: { holdId: string }) {
  const router = useRouter();
  const [booking, setBooking] = useState<BookingDto | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<PaymentOutcome | null>(null);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const idempotencyKeys = useRef<Partial<Record<PaymentOutcome, string>>>({});

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<{ booking: BookingDto }>(`/bookings/${encodeURIComponent(holdId)}`, { signal: controller.signal })
      .then((result) => { setBooking(result.booking); setError(""); })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setError(reason instanceof Error ? reason.message : "This booking could not be loaded.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [holdId]);

  useEffect(() => {
    if (!booking?.holdExpiresAt || booking.status !== "HELD") return;
    const update = () => setRemainingMs(Math.max(0, new Date(booking.holdExpiresAt as string).getTime() - Date.now()));
    const initial = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 1000);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); };
  }, [booking?.holdExpiresAt, booking?.status]);

  async function pay(outcome: PaymentOutcome) {
    if (!booking) return;
    setBusy(outcome);
    setError("");
    setStatusMessage("");
    const key = idempotencyKeys.current[outcome] ?? idempotencyKey();
    idempotencyKeys.current[outcome] = key;
    try {
      const result = await apiFetch<{ booking: BookingDto }>(`/bookings/${encodeURIComponent(booking.id)}/pay`, {
        method: "POST",
        headers: { "Idempotency-Key": key },
        body: JSON.stringify({ outcome })
      });
      setBooking(result.booking);
      if (result.booking.status === "CONFIRMED") router.replace(`/booking/${encodeURIComponent(booking.id)}`);
      else setStatusMessage(outcome === "TIMEOUT" ? "The simulated payment timed out. Your room remains held while the timer is active." : "Payment did not complete. Your room is still held; choose an outcome to retry.");
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 402) {
        setStatusMessage("The simulated payment was declined. Your room is still held; you can try again before the timer ends.");
      } else if (reason instanceof ApiError && reason.status === 504) {
        if (outcome === "TIMEOUT") delete idempotencyKeys.current.TIMEOUT;
        setStatusMessage("The simulated payment timed out. Your room remains held while the timer is active.");
      } else {
        setError(reason instanceof Error ? reason.message : "Payment could not be completed.");
      }
      if (reason instanceof ApiError && reason.payload && typeof reason.payload === "object" && "booking" in reason.payload) {
        setBooking((reason.payload as { booking: BookingDto }).booking);
      }
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <div className="page-width loading-panel" role="status">Loading your held stay…</div>;
  if (error && !booking) return <div className="page-width error-page"><p className="eyebrow">Checkout</p><h1>We couldn’t open this hold.</h1><p role="alert">{error}</p><Link className="button button-dark" href="/my-bookings">View my bookings</Link></div>;
  if (!booking) return null;
  const nights = Math.max(0, Math.round((new Date(`${booking.checkOut}T12:00:00`).getTime() - new Date(`${booking.checkIn}T12:00:00`).getTime()) / 86_400_000));
  const expired = booking.status === "EXPIRED" || (booking.status === "HELD" && remainingMs <= 0);
  const minutes = Math.floor(remainingMs / 60_000);
  const seconds = Math.floor((remainingMs % 60_000) / 1000);

  return (
    <div className="page-width hold-checkout-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/my-bookings">My bookings</Link><span aria-hidden="true">/</span><span>Review and pay</span></nav>
      <div className="hold-checkout-grid">
        <section className="hold-main">
          <p className="eyebrow">Your room is on hold</p><h1>One last look<br />before you confirm.</h1>
          <div className={`hold-timer${expired ? " hold-timer-expired" : ""}`} role="status" aria-live="polite"><span className="timer-icon" aria-hidden="true">◷</span><div><strong>{expired ? "This hold has expired" : `${String(minutes).padStart(2,"0")}:${String(seconds).padStart(2,"0")} left`}</strong><span>{expired ? "The room has been released. Start again to check availability." : "Your room is held while you review the details."}</span></div></div>
          <article className="booking-stay-card"><div className="summary-mark" aria-hidden="true">S</div><div><p className="summary-hotel">{booking.hotelName}</p><p>{booking.roomTypeName} · {booking.city}</p><p>{formatDate(booking.checkIn)} — {formatDate(booking.checkOut)}</p><p>{booking.rooms} {booking.rooms === 1 ? "room" : "rooms"} · {booking.guests} {booking.guests === 1 ? "guest" : "guests"}</p><p className="booking-code">Reference {booking.code}</p></div></article>
          {booking.status === "HELD" && !expired ? <section className="payment-simulator" aria-labelledby="payment-title"><p className="eyebrow">Demo payment only</p><h2 id="payment-title">Choose a test outcome</h2><p>No card details are collected. Pick a deterministic result to exercise the booking flow.</p><div className="payment-actions">{outcomes.map((option) => <button className={`button ${option.value === "SUCCESS" ? "button-search" : "button-outline"}`} type="button" key={option.value} disabled={Boolean(busy) || expired} onClick={() => void pay(option.value)}>{busy === option.value ? "Processing…" : option.label}</button>)}</div><p className="demo-note">This simulator is for software testing and cannot process real payments.</p></section> : booking.status === "CONFIRMED" ? <div className="alert alert-success" role="status">This stay is confirmed. <Link className="text-link" href={`/booking/${encodeURIComponent(booking.id)}`}>View confirmation</Link></div> : <div className="empty-panel compact-empty"><h3>This booking can’t be paid.</h3><p>Its current state is {booking.status.toLowerCase()}. Search again to create a new hold.</p><Link className="button button-search" href="/search">Find another stay</Link></div>}
          {statusMessage && <p className="alert alert-info" role="status">{statusMessage}</p>}{error && <p className="alert alert-error" role="alert">{error}</p>}
        </section>
        <aside><BookingReceipt quote={booking.quote} rooms={booking.rooms} nights={nights} /><p className="policy-note"><strong>Before confirming:</strong> check the dates and total. Confirmation changes this hold into a booked stay.</p></aside>
      </div>
    </div>
  );
}
