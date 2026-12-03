"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { addDays } from "@/lib/api";

export function SearchForm({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const today = new Date();
  const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const minCheckIn = addDays(todayValue, 1);
  const maxCheckIn = addDays(todayValue, 180);
  const start = addDays(todayValue, 3);
  const [city, setCity] = useState("Bengaluru");
  const [checkIn, setCheckIn] = useState(start);
  const [checkOut, setCheckOut] = useState(addDays(start, 2));
  const [guests, setGuests] = useState("2");
  const [rooms, setRooms] = useState("1");
  const [error, setError] = useState("");

  function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checkOut <= checkIn) {
      setError("Choose a checkout date after check-in.");
      return;
    }
    const query = new URLSearchParams({ city: city.trim(), checkIn, checkOut, guests, rooms });
    router.push(`/search?${query.toString()}`);
  }

  return (
    <form className={`search-form${compact ? " search-form-compact" : ""}`} onSubmit={search}>
      <div className="field field-destination">
        <label htmlFor={`destination-${compact ? "compact" : "hero"}`}>Where to?</label>
        <input id={`destination-${compact ? "compact" : "hero"}`} name="city" autoComplete="address-level2" value={city} onChange={(event) => setCity(event.target.value)} placeholder="City or hotel" />
      </div>
      <div className="field">
        <label htmlFor={`checkin-${compact ? "compact" : "hero"}`}>Check-in</label>
        <input id={`checkin-${compact ? "compact" : "hero"}`} name="checkIn" type="date" min={minCheckIn} max={maxCheckIn} value={checkIn} onChange={(event) => { setCheckIn(event.target.value); if (checkOut <= event.target.value) setCheckOut(addDays(event.target.value, 1)); }} required />
      </div>
      <div className="field">
        <label htmlFor={`checkout-${compact ? "compact" : "hero"}`}>Check-out</label>
        <input id={`checkout-${compact ? "compact" : "hero"}`} name="checkOut" type="date" min={addDays(checkIn, 1)} max={addDays(checkIn, 14)} value={checkOut} onChange={(event) => setCheckOut(event.target.value)} required />
      </div>
      <div className="field field-occupancy">
        <label htmlFor={`guests-${compact ? "compact" : "hero"}`}>Guests</label>
        <select id={`guests-${compact ? "compact" : "hero"}`} name="guests" value={guests} onChange={(event) => setGuests(event.target.value)}>
          {[1, 2, 3, 4, 5, 6].map((count) => <option key={count} value={count}>{count} {count === 1 ? "guest" : "guests"}</option>)}
        </select>
      </div>
      <div className="field field-occupancy">
        <label htmlFor={`rooms-${compact ? "compact" : "hero"}`}>Rooms</label>
        <select id={`rooms-${compact ? "compact" : "hero"}`} name="rooms" value={rooms} onChange={(event) => setRooms(event.target.value)}>
          {[1, 2, 3].map((count) => <option key={count} value={count}>{count} {count === 1 ? "room" : "rooms"}</option>)}
        </select>
      </div>
      <button className="button button-search" type="submit">Search stays <span aria-hidden="true">↗</span></button>
      {error && <p className="form-error search-error" role="alert">{error}</p>}
    </form>
  );
}
