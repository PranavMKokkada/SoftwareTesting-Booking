"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { HotelDetailDto } from "@hotel/contracts";
import { apiFetch, formatDate, idempotencyKey } from "@/lib/api";
import { useSession } from "@/providers/SessionProvider";

export function CheckoutStart() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, state } = useSession();
  const hotelId = params.get("hotelId") ?? "";
  const roomTypeId = params.get("roomTypeId") ?? "";
  const checkIn = params.get("checkIn") ?? "";
  const checkOut = params.get("checkOut") ?? "";
  const rooms = Number(params.get("rooms") ?? "1");
  const guests = Number(params.get("guests") ?? "1");
  const [hotel, setHotel] = useState<HotelDetailDto | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const keyRef = useRef<{ payload: string; key: string } | null>(null);
  const returnTo = `/checkout/new?${params.toString()}`;
  const room = useMemo(() => hotel?.roomTypes.find((candidate) => candidate.id === roomTypeId), [hotel, roomTypeId]);

  useEffect(() => {
    if (!hotelId) return;
    const controller = new AbortController();
    apiFetch<{ hotel: HotelDetailDto }>(`/hotels/${encodeURIComponent(hotelId)}`, { signal: controller.signal })
      .then((result) => setHotel(result.hotel))
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setError(reason instanceof Error ? reason.message : "The stay could not be loaded.");
      });
    return () => controller.abort();
  }, [hotelId]);

  async function createHold(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body = { roomTypeId, checkIn, checkOut, rooms, guests, ...(couponCode.trim() ? { couponCode: couponCode.trim() } : {}) };
    const fingerprint = JSON.stringify(body);
    if (!keyRef.current || keyRef.current.payload !== fingerprint) keyRef.current = { payload: fingerprint, key: idempotencyKey() };
    try {
      const result = await apiFetch<{ booking: { id: string } }>("/bookings/holds", {
        method: "POST",
        headers: { "Idempotency-Key": keyRef.current.key },
        body: fingerprint
      });
      router.replace(`/checkout/${encodeURIComponent(result.booking.id)}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "A booking hold could not be created.");
      setBusy(false);
    }
  }

  if (!hotelId || !roomTypeId || !checkIn || !checkOut) return <div className="page-width error-page"><p className="eyebrow">Checkout</p><h1>Your stay details are missing.</h1><p>Choose dates and a room before starting checkout.</p><Link className="button button-dark" href="/search">Search stays</Link></div>;
  if (state === "loading") return <div className="page-width loading-panel" role="status">Checking your account…</div>;
  if (!user) return <div className="page-width auth-required"><p className="eyebrow">Almost there</p><h1>Sign in to hold this room.</h1><p>Your stay dates are saved. Sign in or create an account to reserve the room for 10 minutes.</p><div className="button-row"><Link className="button button-search" href={`/login?returnTo=${encodeURIComponent(returnTo)}`}>Sign in</Link><Link className="button button-outline" href={`/register?returnTo=${encodeURIComponent(returnTo)}`}>Create account</Link></div></div>;
  if (error && !hotel) return <div className="page-width error-page"><p className="eyebrow">Checkout</p><h1>We couldn’t load this stay.</h1><p role="alert">{error}</p><Link className="button button-dark" href="/search">Back to search</Link></div>;
  if (!hotel || !room) return <div className="page-width loading-panel" role="status">Loading your stay…</div>;

  return (
    <div className="page-width checkout-start-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/search">Stays</Link><span aria-hidden="true">/</span><Link href={`/hotels/${encodeURIComponent(hotelId)}?${params}`}>{hotel.name}</Link><span aria-hidden="true">/</span><span>Checkout</span></nav>
      <div className="checkout-start-grid">
        <section className="checkout-intro"><p className="eyebrow">A quick room hold</p><h1>Review the details<br />before you confirm.</h1><p>Your room will be held for 10 minutes. The full price comes from the server and will be shown before the simulated payment step.</p><div className="stay-summary-card"><div className="summary-mark" aria-hidden="true">S</div><div><p className="summary-hotel">{hotel.name}</p><p>{room.name} · {hotel.city}</p><p>{formatDate(checkIn)} — {formatDate(checkOut)}</p><p>{rooms} {rooms === 1 ? "room" : "rooms"} · {guests} {guests === 1 ? "guest" : "guests"}</p></div></div><p className="policy-note"><strong>Checkout is exclusive.</strong> Your checkout day is not counted as a night.</p></section>
        <section className="hold-card" aria-labelledby="hold-title"><p className="eyebrow">Secure your dates</p><h2 id="hold-title">Create a temporary hold</h2><p>This step reserves inventory. It does not charge money.</p><form className="stack-form" onSubmit={createHold}>
          <div className="field"><label htmlFor="checkout-coupon">Discount code <span className="optional-label">Optional</span></label><input id="checkout-coupon" autoCapitalize="characters" value={couponCode} onChange={(event) => { setCouponCode(event.target.value); keyRef.current = null; }} placeholder="Try SAVE10" maxLength={32} /></div>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          <button className="button button-search button-full" type="submit" disabled={busy}>{busy ? "Creating your hold…" : "Hold this room"}</button>
          <p className="field-help">No card or payment details are collected by this demo.</p>
        </form></section>
      </div>
    </div>
  );
}
