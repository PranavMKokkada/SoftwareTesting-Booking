"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { HotelDetailDto } from "@/lib/api";
import { addDays, apiFetch, formatDate, formatRupees } from "@/lib/api";
import { HotelIllustration } from "@/components/HotelIllustration";

export function HotelDetails({ hotelId }: { hotelId: string }) {
  const params = useSearchParams();
  const today = new Date();
  const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const initialCheckIn = params.get("checkIn") ?? addDays(todayValue, 3);
  const [hotel, setHotel] = useState<HotelDetailDto | null>(null);
  const [selectedId, setSelectedId] = useState(params.get("roomTypeId") ?? "");
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(params.get("checkOut") ?? addDays(initialCheckIn, 2));
  const [rooms, setRooms] = useState(Number(params.get("rooms") ?? 1));
  const [guests, setGuests] = useState(Number(params.get("guests") ?? 2));
  const [availability, setAvailability] = useState<{ key: string; available: boolean; message: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<{ hotel: HotelDetailDto }>(`/hotels/${encodeURIComponent(hotelId)}`, { signal: controller.signal })
      .then(({ hotel: result }) => {
        setHotel(result);
        setSelectedId((current) => current || result.roomTypes[0]?.id || "");
      })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setError(reason instanceof Error ? reason.message : "This stay could not be loaded.");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [hotelId]);

  const availabilityKey = JSON.stringify([selectedId, checkIn, checkOut, rooms]);
  const validStay = checkOut > checkIn;

  useEffect(() => {
    const controller = new AbortController();
    if (!selectedId || !validStay) return () => controller.abort();
    const query = new URLSearchParams({ roomTypeId: selectedId, checkIn, checkOut, rooms: String(rooms) });
    apiFetch<{ available: boolean }>(`/availability?${query}`, { signal: controller.signal })
      .then((result) => setAvailability({ key: availabilityKey, available: result.available, message: result.available ? "Available for every night of your stay." : "This room type is not available for every night." }))
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setAvailability({ key: availabilityKey, available: false, message: reason instanceof Error ? reason.message : "Availability could not be checked." });
      });
    return () => controller.abort();
  }, [availabilityKey, checkIn, checkOut, rooms, selectedId, validStay]);

  if (loading) return <div className="page-width loading-panel" role="status">Loading stay details…</div>;
  if (error || !hotel) return <div className="page-width error-page"><p className="eyebrow">Stay not found</p><h1>We couldn’t open this place.</h1><p role="alert">{error || "This hotel may no longer be available."}</p><Link className="button button-dark" href="/search">Back to search</Link></div>;

  const selected = hotel.roomTypes.find((room) => room.id === selectedId) ?? hotel.roomTypes[0];
  const currentAvailability = availability?.key === availabilityKey ? availability : null;
  const availabilityMessage = !validStay ? "Choose a checkout date after check-in." : currentAvailability?.message ?? "Checking each night…";
  const available = currentAvailability?.available === true;
  const canBook = Boolean(selected && available && validStay && guests > 0 && guests <= rooms * selected.maxGuests);
  const checkoutQuery = new URLSearchParams({ hotelId, roomTypeId: selected?.id ?? "", checkIn, checkOut, rooms: String(rooms), guests: String(guests) });

  return (
    <div className="page-width hotel-detail-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/search">Stays</Link><span aria-hidden="true">/</span><span>{hotel.city}</span></nav>
      <div className="detail-hero"><HotelIllustration seed={hotel.id} /><div className="detail-heading"><p className="eyebrow">{hotel.city} · {hotel.ratingDisplay} guest rating</p><h1>{hotel.name}</h1><p>{hotel.addressText}</p><p className="detail-description">{hotel.description}</p></div></div>
      <div className="hotel-detail-grid">
        <section className="room-options" aria-labelledby="rooms-title"><div className="section-heading compact-heading"><div><p className="eyebrow">Make it yours</p><h2 id="rooms-title">Choose a room</h2></div></div>
          {hotel.roomTypes.map((room) => <label className={`room-option${room.id === selected?.id ? " room-option-selected" : ""}`} key={room.id}>
            <input type="radio" name="roomType" value={room.id} checked={room.id === selected?.id} onChange={() => setSelectedId(room.id)} />
            <span className="room-radio" aria-hidden="true" />
            <span className="room-copy"><strong>{room.name}</strong><span>Up to {room.maxGuests} guests</span><span>{room.amenities.join(" · ")}</span></span>
            <span className="room-rate"><strong>{formatRupees(room.nightlyRatePaise)}</strong><span>per night</span></span>
          </label>)}
        </section>
        <aside className="booking-panel" aria-labelledby="booking-title">
          <p className="eyebrow">Your dates</p><h2 id="booking-title">Plan your stay</h2>
          <div className="booking-date-grid">
            <div className="field"><label htmlFor="detail-checkin">Check-in</label><input id="detail-checkin" type="date" min={addDays(todayValue, 1)} max={addDays(todayValue, 180)} value={checkIn} onChange={(event) => { setCheckIn(event.target.value); if (checkOut <= event.target.value) setCheckOut(addDays(event.target.value, 1)); }} /></div>
            <div className="field"><label htmlFor="detail-checkout">Check-out</label><input id="detail-checkout" type="date" min={addDays(checkIn, 1)} max={addDays(checkIn, 14)} value={checkOut} onChange={(event) => setCheckOut(event.target.value)} /></div>
          </div>
          <div className="booking-date-grid">
            <div className="field"><label htmlFor="detail-guests">Guests</label><select id="detail-guests" value={guests} onChange={(event) => setGuests(Number(event.target.value))}>{Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option value={n} key={n}>{n}</option>)}</select></div>
            <div className="field"><label htmlFor="detail-rooms">Rooms</label><select id="detail-rooms" value={rooms} onChange={(event) => setRooms(Number(event.target.value))}>{[1,2,3].map((n) => <option value={n} key={n}>{n}</option>)}</select></div>
          </div>
          {selected && <div className="detail-estimate"><span>{formatRupees(selected.nightlyRatePaise)} <small>per room · nightly</small></span><span>{selected.name}</span></div>}
          <p className={`availability-message${available === false ? " availability-unavailable" : ""}`} role="status"><span className={`availability-dot${available ? " is-available" : ""}`} />{availabilityMessage}</p>
          {selected && guests > rooms * selected.maxGuests && <p className="field-error" role="alert">This room selection accommodates up to {rooms * selected.maxGuests} guests.</p>}
          <Link aria-disabled={!canBook} className={`button button-search button-full${canBook ? "" : " button-disabled"}`} href={canBook ? `/checkout/new?${checkoutQuery}` : "#booking-title"} onClick={(event) => { if (!canBook) event.preventDefault(); }}>Continue to checkout <span aria-hidden="true">↗</span></Link>
          <p className="booking-note">A 10-minute hold lets you review the full price before confirming.</p>
        </aside>
      </div>
      <section className="amenities-section"><p className="eyebrow">Good to know</p><h2>Little comforts, included.</h2><div className="amenity-list">{hotel.amenities.map((amenity) => <span className="amenity-chip" key={amenity}>{amenity}</span>)}</div><p className="stay-date-note">{formatDate(checkIn)} to {formatDate(checkOut)} · Checkout day is not charged as a night.</p></section>
    </div>
  );
}
