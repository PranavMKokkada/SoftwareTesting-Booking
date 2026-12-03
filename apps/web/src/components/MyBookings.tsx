"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { BookingDto } from "@hotel/contracts";
import { ApiError, apiFetch, formatDate, formatRupees, idempotencyKey } from "@/lib/api";
import { useSession } from "@/providers/SessionProvider";

function refundCutoff(checkIn: string): number {
  return new Date(`${checkIn}T15:00:00+05:30`).getTime() - 24 * 60 * 60 * 1000;
}

export function MyBookings() {
  const { user, state } = useSession();
  const [bookings, setBookings] = useState<BookingDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<BookingDto | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [notice, setNotice] = useState("");
  const [now, setNow] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelKeys = useRef<Record<string, { fingerprint: string; key: string }>>({});

  useEffect(() => {
    const controller = new AbortController();
    if (user) {
      apiFetch<{ bookings: BookingDto[] }>("/bookings", { signal: controller.signal })
        .then((result) => setBookings(result.bookings))
        .catch((reason: unknown) => {
          if (reason instanceof DOMException && reason.name === "AbortError") return;
          setError(reason instanceof Error ? reason.message : "Your bookings could not be loaded.");
        })
        .finally(() => setLoading(false));
    }
    return () => controller.abort();
  }, [user, state]);

  useEffect(() => {
    if (selected && !dialogRef.current?.open) dialogRef.current?.showModal();
  }, [selected]);

  useEffect(() => {
    const initial = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); };
  }, []);

  function closeDialog() {
    dialogRef.current?.close();
    setSelected(null);
    setReason("");
    setCancelError("");
  }

  async function confirmCancellation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    setCancelError("");
    const body = reason.trim() ? { reason: reason.trim() } : {};
    const fingerprint = JSON.stringify(body);
    let cancelAttempt = cancelKeys.current[selected.id];
    if (!cancelAttempt || cancelAttempt.fingerprint !== fingerprint) {
      cancelAttempt = { fingerprint, key: idempotencyKey() };
      cancelKeys.current[selected.id] = cancelAttempt;
    }
    try {
      const result = await apiFetch<{ booking: BookingDto; refund: { amountPaise: number } }>(`/bookings/${encodeURIComponent(selected.id)}/cancel`, {
        method: "POST",
        headers: { "Idempotency-Key": cancelAttempt.key },
        body: fingerprint
      });
      setBookings((current) => current.map((booking) => booking.id === result.booking.id ? result.booking : booking));
      setNotice(`Booking cancelled. Simulated refund: ${formatRupees(result.refund.amountPaise)}.`);
      closeDialog();
    } catch (failure) {
      setCancelError(failure instanceof Error ? failure.message : "The cancellation could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading" || (user && loading)) return <div className="page-width loading-panel" role="status">Loading your bookings…</div>;
  if (!user) return <div className="page-width auth-required"><p className="eyebrow">Your stays</p><h1>Sign in to see your bookings.</h1><p>Only you can view or manage your reservation history.</p><Link className="button button-search" href="/login?returnTo=%2Fmy-bookings">Sign in</Link></div>;

  const fullRefund = selected ? now <= refundCutoff(selected.checkIn) : false;
  const estimate = selected && fullRefund ? selected.quote.totalPaise : 0;

  return <div className="page-width bookings-page"><div className="bookings-heading"><div><p className="eyebrow">Your travel plans</p><h1>My bookings</h1><p>Your stay details and booking status, all in one place.</p></div><Link className="button button-outline" href="/search">Find a stay <span aria-hidden="true">↗</span></Link></div>
    {notice && <p className="alert alert-success" role="status">{notice}</p>}{error && <p className="alert alert-error" role="alert">{error}</p>}
    {bookings.length === 0 && !error ? <div className="empty-panel bookings-empty"><div className="empty-sun" aria-hidden="true" /><h2>No bookings yet.</h2><p>When you reserve a stay, its dates and details will appear here.</p><Link className="button button-search" href="/search">Find a stay</Link></div> : <div className="booking-list">{bookings.map((booking) => <article className="booking-row" key={booking.id}><div className="booking-row-main"><div className="booking-row-icon" aria-hidden="true">S</div><div><p className="hotel-city">{booking.city}</p><h2>{booking.hotelName}</h2><p>{booking.roomTypeName} · {booking.rooms} {booking.rooms === 1 ? "room" : "rooms"} · {booking.guests} {booking.guests === 1 ? "guest" : "guests"}</p><p>{formatDate(booking.checkIn)} — {formatDate(booking.checkOut)}</p><p className="booking-code">Ref. {booking.code}</p></div></div><div className="booking-row-side"><span className={`status-pill status-${booking.status.toLowerCase()}`}>{booking.status.toLowerCase()}</span><strong>{formatRupees(booking.quote.totalPaise)}</strong><div className="booking-actions">{booking.status === "HELD" && booking.holdExpiresAt && new Date(booking.holdExpiresAt).getTime() > now && <Link className="text-link" href={`/checkout/${encodeURIComponent(booking.id)}`}>Continue checkout</Link>}{booking.status === "CONFIRMED" && <button className="text-button text-danger" type="button" onClick={() => { setSelected(booking); setNotice(""); }}>Cancel booking</button>}{booking.status === "CONFIRMED" && <Link className="text-link" href={`/booking/${encodeURIComponent(booking.id)}`}>View receipt</Link>}</div></div></article>)}</div>}
    <dialog className="cancel-dialog" ref={dialogRef} aria-labelledby="cancel-title" onCancel={(event) => { event.preventDefault(); closeDialog(); }} onClick={(event) => { if (event.target === dialogRef.current) closeDialog(); }}>
      {selected && <form className="cancel-dialog-content" onSubmit={confirmCancellation}><p className="eyebrow">Cancellation policy</p><h2 id="cancel-title">Cancel this stay?</h2><p><strong>{selected.hotelName}</strong><br />{formatDate(selected.checkIn)} — {formatDate(selected.checkOut)}</p><div className="refund-preview"><span>{fullRefund ? "Estimated mock refund" : "Mock refund after cancellation"}</span><strong>{formatRupees(estimate)}</strong><p>{fullRefund ? `Cancel by ${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(refundCutoff(selected.checkIn))} hotel time for a full mock refund.` : "The 24-hour cutoff has passed. The mock refund is ₹0.00."} Capacity will be released after cancellation.</p></div><div className="field"><label htmlFor="cancel-reason">Reason <span className="optional-label">Optional</span></label><textarea id="cancel-reason" rows={3} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} /></div>{cancelError && <p className="alert alert-error" role="alert">{cancelError}</p>}<div className="dialog-actions"><button className="button button-outline" type="button" onClick={closeDialog} disabled={busy}>Keep booking</button><button className="button button-danger" type="submit" disabled={busy}>{busy ? "Cancelling…" : "Confirm cancellation"}</button></div><p className="field-help">The server determines the final refund from hotel-local time.</p></form>}
    </dialog>
  </div>;
}
