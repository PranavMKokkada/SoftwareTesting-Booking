"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { HotelSearchResultDto } from "@/lib/api";
import { addDays, apiFetch } from "@/lib/api";
import { HotelCard } from "@/components/HotelCard";

export function SearchExplorer() {
  const params = useSearchParams();
  const router = useRouter();
  const today = new Date();
  const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const defaultCheckIn = addDays(todayValue, 3);
  const [city, setCity] = useState(params.get("city") ?? "Bengaluru");
  const [checkIn, setCheckIn] = useState(params.get("checkIn") ?? defaultCheckIn);
  const [checkOut, setCheckOut] = useState(params.get("checkOut") ?? addDays(defaultCheckIn, 2));
  const [guests, setGuests] = useState(params.get("guests") ?? "2");
  const [rooms, setRooms] = useState(params.get("rooms") ?? "1");
  const [maxPrice, setMaxPrice] = useState(params.get("maxPricePaise") ? String(Number(params.get("maxPricePaise")) / 100) : "");
  const [sort, setSort] = useState(params.get("sort") ?? "price_asc");
  const [stays, setStays] = useState<HotelSearchResultDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const paramsKey = params.toString();

  useEffect(() => {
    const controller = new AbortController();
    const fromUrl = new URLSearchParams(paramsKey);
    const activeCheckIn = fromUrl.get("checkIn") ?? defaultCheckIn;
    const activeQuery = new URLSearchParams({
      checkIn: activeCheckIn,
      checkOut: fromUrl.get("checkOut") ?? addDays(activeCheckIn, 2),
      guests: fromUrl.get("guests") ?? "2",
      rooms: fromUrl.get("rooms") ?? "1",
      sort: fromUrl.get("sort") ?? "price_asc",
      pageSize: "12"
    });
    const activeCity = fromUrl.get("city");
    const maximum = fromUrl.get("maxPricePaise");
    if (activeCity) activeQuery.set("city", activeCity);
    if (maximum) activeQuery.set("maxPricePaise", maximum);
    apiFetch<{ results: HotelSearchResultDto[] }>(`/hotels?${activeQuery}`, { signal: controller.signal })
      .then((result) => { setStays(result.results); setError(""); })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setError(reason instanceof Error ? reason.message : "Stays could not be loaded. Try again.");
        setStays([]);
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [paramsKey, defaultCheckIn]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checkOut <= checkIn) {
      setError("Choose a checkout date after check-in.");
      return;
    }
    const query = new URLSearchParams({ city: city.trim(), checkIn, checkOut, guests, rooms, sort });
    if (maxPrice) query.set("maxPricePaise", String(Math.round(Number(maxPrice) * 100)));
    setLoading(true);
    setError("");
    router.push(`/search?${query}`);
  }

  return (
    <div className="page-width search-page">
      <div className="search-page-heading">
        <div><p className="eyebrow">Search stays</p><h1>Find somewhere<br className="mobile-break" /> to settle in.</h1><p>Availability is checked for every night of your stay.</p></div>
        <div className="search-page-aside"><span className="aside-dash" /><p>Good trips begin<br />with the right dates.</p></div>
      </div>
      <form className="search-form filter-form" onSubmit={submit}>
        <div className="field"><label htmlFor="search-city">City</label><input id="search-city" value={city} onChange={(event) => setCity(event.target.value)} maxLength={80} placeholder="Any city" /></div>
        <div className="field"><label htmlFor="search-checkin">Check-in</label><input id="search-checkin" type="date" min={addDays(todayValue, 1)} max={addDays(todayValue, 180)} value={checkIn} onChange={(event) => { setCheckIn(event.target.value); if (checkOut <= event.target.value) setCheckOut(addDays(event.target.value, 1)); }} required /></div>
        <div className="field"><label htmlFor="search-checkout">Check-out</label><input id="search-checkout" type="date" min={addDays(checkIn, 1)} max={addDays(checkIn, 14)} value={checkOut} onChange={(event) => setCheckOut(event.target.value)} required /></div>
        <div className="field field-occupancy"><label htmlFor="search-guests">Guests</label><select id="search-guests" value={guests} onChange={(event) => setGuests(event.target.value)}>{[1,2,3,4,5,6].map((n) => <option value={n} key={n}>{n}</option>)}</select></div>
        <div className="field field-occupancy"><label htmlFor="search-rooms">Rooms</label><select id="search-rooms" value={rooms} onChange={(event) => setRooms(event.target.value)}>{[1,2,3].map((n) => <option value={n} key={n}>{n}</option>)}</select></div>
        <button className="button button-search" type="submit">Update search <span aria-hidden="true">↗</span></button>
        <div className="field field-price"><label htmlFor="max-price">Max nightly rate (₹)</label><input id="max-price" inputMode="decimal" type="number" min="0" step="1" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder="Any price" /></div>
        <div className="field field-sort"><label htmlFor="sort-results">Sort by</label><select id="sort-results" value={sort} onChange={(event) => setSort(event.target.value)}><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="rating_desc">Guest rating</option></select></div>
      </form>
      <section className="results-section" aria-labelledby="results-title">
        <div className="results-heading"><div><p className="eyebrow">Your shortlist</p><h2 id="results-title">{city.trim() || "Available"} stays</h2></div><p>{loading ? "Checking live availability…" : `${stays.length} ${stays.length === 1 ? "room option" : "room options"}`}</p></div>
        {error && <div className="alert alert-error" role="alert"><span>{error}</span><button className="text-button" onClick={() => { const query = new URLSearchParams(paramsKey); const controller = new AbortController(); setLoading(true); apiFetch<{ results: HotelSearchResultDto[] }>(`/hotels?${query}`, { signal: controller.signal }).then((result) => { setStays(result.results); setError(""); }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Stays could not be loaded.")).finally(() => setLoading(false)); }} type="button">Try again</button></div>}
        {loading && <div className="loading-panel" role="status"><span className="loading-dot" />Checking room availability for these dates…</div>}
        {!loading && !error && stays.length === 0 && <div className="empty-panel"><div className="empty-sun" aria-hidden="true" /><h3>No stays match those dates yet.</h3><p>Try nearby dates, another city, or a higher nightly price.</p><Link className="button button-outline" href="/search">Change your search</Link></div>}
        {!loading && !error && stays.length > 0 && <div className="hotel-grid">{stays.map((stay) => <HotelCard key={stay.roomTypeId} stay={stay} checkIn={checkIn} checkOut={checkOut} guests={Number(guests)} rooms={Number(rooms)} />)}</div>}
      </section>
    </div>
  );
}
