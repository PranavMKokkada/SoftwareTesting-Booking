"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { BookingDto } from "@hotel/contracts";
import { apiFetch, formatDate, formatRupees } from "@/lib/api";
import { useSession } from "@/providers/SessionProvider";

type AdminRoomType = {
  id: string;
  hotelId: string;
  name: string;
  maxGuests: number;
  nightlyRatePaise: number;
  amenities: string[];
  active: boolean;
};

type AdminHotel = {
  id: string;
  name: string;
  city: string;
  timezone: "Asia/Kolkata";
  addressText: string;
  description: string;
  ratingDisplay: string;
  amenities: string[];
  roomTypes: AdminRoomType[];
};

type AuditEntry = {
  id: string;
  actorId: string;
  action: string;
  entityId: string;
  beforeJson: unknown;
  afterJson: unknown;
  createdAt: string;
};

type AdminData = { hotels: AdminHotel[]; bookings: BookingDto[]; entries: AuditEntry[] };

function parseAmenities(value: string): string[] {
  return value.split(",").map((entry) => entry.trim()).filter(Boolean);
}

function CreateHotelForm({ onSaved }: { onSaved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await apiFetch("/admin/hotels", { method: "POST", body: JSON.stringify({
        name: String(form.get("name")), city: String(form.get("city")), timezone: "Asia/Kolkata",
        addressText: String(form.get("addressText")), description: String(form.get("description")),
        ratingDisplay: String(form.get("ratingDisplay")), amenities: parseAmenities(String(form.get("amenities")))
      }) });
      event.currentTarget.reset();
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Hotel could not be added.");
    } finally {
      setBusy(false);
    }
  }
  return <form className="admin-form-grid" onSubmit={submit}><div className="field"><label htmlFor="new-hotel-name">Hotel name</label><input id="new-hotel-name" name="name" required maxLength={120} /></div><div className="field"><label htmlFor="new-hotel-city">City</label><input id="new-hotel-city" name="city" required maxLength={80} placeholder="Bengaluru, Mysuru or Goa" /></div><div className="field field-wide"><label htmlFor="new-hotel-address">Address</label><input id="new-hotel-address" name="addressText" required maxLength={200} /></div><div className="field field-wide"><label htmlFor="new-hotel-description">Description</label><textarea id="new-hotel-description" name="description" required maxLength={1000} rows={3} /></div><div className="field"><label htmlFor="new-hotel-rating">Display rating</label><input id="new-hotel-rating" name="ratingDisplay" required maxLength={16} placeholder="4.8" /></div><div className="field"><label htmlFor="new-hotel-amenities">Amenities</label><input id="new-hotel-amenities" name="amenities" placeholder="Wi-Fi, Breakfast" /></div>{error && <p className="field-wide alert alert-error" role="alert">{error}</p>}<button className="button button-search field-wide" type="submit" disabled={busy}>{busy ? "Adding hotel…" : "Add hotel"}</button></form>;
}

function CreateRoomTypeForm({ hotels, onSaved }: { hotels: AdminHotel[]; onSaved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await apiFetch("/admin/room-types", { method: "POST", body: JSON.stringify({
        hotelId: String(form.get("hotelId")), name: String(form.get("name")), maxGuests: Number(form.get("maxGuests")),
        nightlyRatePaise: Math.round(Number(form.get("nightlyRate")) * 100), amenities: parseAmenities(String(form.get("amenities"))),
        initialInventoryUnits: Number(form.get("initialInventoryUnits"))
      }) });
      event.currentTarget.reset();
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Room type could not be added.");
    } finally {
      setBusy(false);
    }
  }
  return <form className="admin-form-grid" onSubmit={submit}><div className="field field-wide"><label htmlFor="new-room-hotel">Hotel</label><select id="new-room-hotel" name="hotelId" required defaultValue="">{hotels.map((hotel) => <option value={hotel.id} key={hotel.id}>{hotel.name} · {hotel.city}</option>)}</select></div><div className="field"><label htmlFor="new-room-name">Room type</label><input id="new-room-name" name="name" required maxLength={100} /></div><div className="field"><label htmlFor="new-room-guests">Guests per room</label><input id="new-room-guests" name="maxGuests" type="number" min="1" max="24" defaultValue="2" required /></div><div className="field"><label htmlFor="new-room-rate">Nightly rate (₹)</label><input id="new-room-rate" name="nightlyRate" type="number" min="1" step="0.01" required /></div><div className="field"><label htmlFor="new-room-units">Units per night</label><input id="new-room-units" name="initialInventoryUnits" type="number" min="0" max="100" defaultValue="2" required /></div><div className="field field-wide"><label htmlFor="new-room-amenities">Amenities</label><input id="new-room-amenities" name="amenities" placeholder="Wi-Fi, Breakfast" /></div>{error && <p className="field-wide alert alert-error" role="alert">{error}</p>}<button className="button button-search field-wide" type="submit" disabled={busy || !hotels.length}>{busy ? "Adding room…" : "Add room type"}</button></form>;
}

function HotelManagementCard({ hotel, onSaved }: { hotel: AdminHotel; onSaved: () => void }) {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");

  async function updateHotel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusyId("hotel"); setError(""); setNotice("");
    try {
      await apiFetch(`/admin/hotels/${encodeURIComponent(hotel.id)}`, { method: "PATCH", body: JSON.stringify({
        name: String(form.get("name")), city: String(form.get("city")), addressText: String(form.get("addressText")),
        description: String(form.get("description")), ratingDisplay: String(form.get("ratingDisplay"))
      }) });
      setNotice("Hotel details saved."); onSaved();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Hotel update failed."); }
    finally { setBusyId(""); }
  }

  async function updateRoom(event: FormEvent<HTMLFormElement>, room: AdminRoomType) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusyId(room.id); setError(""); setNotice("");
    try {
      await apiFetch(`/admin/room-types/${encodeURIComponent(room.id)}`, { method: "PATCH", body: JSON.stringify({
        maxGuests: Number(form.get("maxGuests")), nightlyRatePaise: Math.round(Number(form.get("nightlyRate")) * 100), active: form.get("active") === "on"
      }) });
      setNotice(`${room.name} settings saved.`); onSaved();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Room type update failed."); }
    finally { setBusyId(""); }
  }

  async function updateInventory(event: FormEvent<HTMLFormElement>, room: AdminRoomType) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const date = String(form.get("date"));
    setBusyId(`${room.id}-inventory`); setError(""); setNotice("");
    try {
      await apiFetch(`/admin/inventory/${encodeURIComponent(room.id)}/${encodeURIComponent(date)}`, { method: "PATCH", body: JSON.stringify({ totalUnits: Number(form.get("totalUnits")) }) });
      setNotice(`Inventory updated for ${room.name} on ${formatDate(date)}.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Inventory update failed."); }
    finally { setBusyId(""); }
  }

  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const minDate = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth()+1).padStart(2,"0")}-${String(tomorrow.getDate()).padStart(2,"0")}`;
  return <article className="admin-hotel-card"><div className="admin-hotel-heading"><div><p className="hotel-city">{hotel.city}</p><h3>{hotel.name}</h3></div><span className="status-pill status-confirmed">Active listing</span></div>
    {notice && <p className="alert alert-success" role="status">{notice}</p>}{error && <p className="alert alert-error" role="alert">{error}</p>}
    <details className="admin-details"><summary>Edit hotel details</summary><form className="admin-form-grid admin-edit-form" onSubmit={updateHotel}><div className="field"><label htmlFor={`hotel-name-${hotel.id}`}>Name</label><input id={`hotel-name-${hotel.id}`} name="name" defaultValue={hotel.name} required maxLength={120} /></div><div className="field"><label htmlFor={`hotel-city-${hotel.id}`}>City</label><input id={`hotel-city-${hotel.id}`} name="city" defaultValue={hotel.city} required maxLength={80} /></div><div className="field field-wide"><label htmlFor={`hotel-address-${hotel.id}`}>Address</label><input id={`hotel-address-${hotel.id}`} name="addressText" defaultValue={hotel.addressText} required maxLength={200} /></div><div className="field field-wide"><label htmlFor={`hotel-desc-${hotel.id}`}>Description</label><textarea id={`hotel-desc-${hotel.id}`} name="description" defaultValue={hotel.description} rows={2} maxLength={1000} /></div><div className="field"><label htmlFor={`hotel-rating-${hotel.id}`}>Display rating</label><input id={`hotel-rating-${hotel.id}`} name="ratingDisplay" defaultValue={hotel.ratingDisplay} maxLength={16} /></div><button className="button button-outline field-wide" type="submit" disabled={busyId === "hotel"}>{busyId === "hotel" ? "Saving…" : "Save hotel details"}</button></form></details>
    <div className="admin-room-list"><h4>Room types</h4>{hotel.roomTypes.map((room) => <div className="admin-room" key={room.id}><div className="admin-room-label"><strong>{room.name}</strong><span>{formatRupees(room.nightlyRatePaise)} / night</span></div><form className="admin-room-edit" onSubmit={(event) => void updateRoom(event, room)}><div className="field"><label htmlFor={`room-rate-${room.id}`}>Nightly rate (₹)</label><input id={`room-rate-${room.id}`} name="nightlyRate" type="number" min="0.01" step="0.01" defaultValue={(room.nightlyRatePaise / 100).toFixed(2)} required /></div><div className="field"><label htmlFor={`room-max-${room.id}`}>Guests per room</label><input id={`room-max-${room.id}`} name="maxGuests" type="number" min="1" max="24" defaultValue={room.maxGuests} required /></div><label className="check-field"><input name="active" type="checkbox" defaultChecked={room.active} /> Listed</label><button className="button button-small button-outline" type="submit" disabled={busyId === room.id}>{busyId === room.id ? "Saving…" : "Save room"}</button></form>
      <form className="inventory-form" onSubmit={(event) => void updateInventory(event, room)}><p>Adjust nightly capacity</p><div className="field"><label htmlFor={`inv-date-${room.id}`}>Night</label><input id={`inv-date-${room.id}`} name="date" type="date" min={minDate} required /></div><div className="field"><label htmlFor={`inv-count-${room.id}`}>Total rooms</label><input id={`inv-count-${room.id}`} name="totalUnits" type="number" min="0" max="100" defaultValue="2" required /></div><button className="button button-small button-outline" type="submit" disabled={busyId === `${room.id}-inventory`}>{busyId === `${room.id}-inventory` ? "Saving…" : "Update inventory"}</button></form>
    </div>)}</div>
  </article>;
}

export function AdminDashboard() {
  const { user, state } = useSession();
  const [data, setData] = useState<AdminData>({ hotels: [], bookings: [], entries: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshIndex, setRefreshIndex] = useState(0);

  const reload = useCallback(() => setRefreshIndex((index) => index + 1), []);
  useEffect(() => {
    if (!user || user.role !== "ADMIN") return;
    const controller = new AbortController();
    Promise.all([
      apiFetch<{ hotels: AdminHotel[] }>("/admin/hotels", { signal: controller.signal }),
      apiFetch<{ bookings: BookingDto[] }>("/admin/bookings", { signal: controller.signal }),
      apiFetch<{ entries: AuditEntry[] }>("/admin/audit", { signal: controller.signal })
    ]).then(([hotelResult, bookingResult, auditResult]) => setData({ hotels: hotelResult.hotels, bookings: bookingResult.bookings, entries: auditResult.entries }))
      .catch((reason: unknown) => { if (reason instanceof DOMException && reason.name === "AbortError") return; setError(reason instanceof Error ? reason.message : "Admin data could not be loaded."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [user, refreshIndex]);

  if (state === "loading" || (user?.role === "ADMIN" && loading)) return <div className="page-width loading-panel" role="status">Loading admin workspace…</div>;
  if (!user) return <div className="page-width auth-required"><p className="eyebrow">Admin access</p><h1>Sign in to manage stays.</h1><p>Hotel and room management is restricted to administrator accounts.</p><Link className="button button-search" href="/login?returnTo=%2Fadmin">Sign in</Link></div>;
  if (user.role !== "ADMIN") return <div className="page-width error-page"><p className="eyebrow">Access restricted</p><h1>This workspace is for admins.</h1><p>Your account does not have permission to manage hotels or inventory.</p><Link className="button button-outline" href="/">Back to StayWise</Link></div>;

  return <div className="page-width admin-page"><div className="admin-page-heading"><div><p className="eyebrow">StayWise operations</p><h1>Manage your stays.</h1><p>Hotel listings, nightly inventory, bookings and the audit trail.</p></div><span className="admin-role-pill">Administrator</span></div>{error && <p className="alert alert-error" role="alert">{error}</p>}
    <section className="admin-section" aria-labelledby="create-hotel-title"><div className="admin-section-heading"><div><p className="eyebrow">Catalog</p><h2 id="create-hotel-title">Add a hotel</h2></div><p>Fictional listings for the local demo only.</p></div><CreateHotelForm onSaved={reload} /></section>
    <section className="admin-section" aria-labelledby="create-room-title"><div className="admin-section-heading"><div><p className="eyebrow">Room inventory</p><h2 id="create-room-title">Add a room type</h2></div><p>Capacity is generated for the next 180 nights.</p></div><CreateRoomTypeForm hotels={data.hotels} onSaved={reload} /></section>
    <section className="admin-section" aria-labelledby="hotel-list-title"><div className="admin-section-heading"><div><p className="eyebrow">Current catalog</p><h2 id="hotel-list-title">Hotels and rooms</h2></div><p>{data.hotels.length} {data.hotels.length === 1 ? "hotel" : "hotels"}</p></div>{data.hotels.length ? <div className="admin-hotel-list">{data.hotels.map((hotel) => <HotelManagementCard key={hotel.id} hotel={hotel} onSaved={reload} />)}</div> : <p className="inline-state">No hotels yet. Add a listing above.</p>}</section>
    <section className="admin-section" aria-labelledby="admin-bookings-title"><div className="admin-section-heading"><div><p className="eyebrow">Reservations</p><h2 id="admin-bookings-title">Recent bookings</h2></div><p>Admin visibility only. Customer bookings cannot be changed here.</p></div>{data.bookings.length ? <div className="table-scroll"><table className="admin-table"><thead><tr><th>Reference</th><th>Stay</th><th>Dates</th><th>Status</th><th>Total</th></tr></thead><tbody>{data.bookings.map((booking) => <tr key={booking.id}><td>{booking.code}</td><td>{booking.hotelName} · {booking.roomTypeName}</td><td>{formatDate(booking.checkIn)} — {formatDate(booking.checkOut)}</td><td><span className={`status-pill status-${booking.status.toLowerCase()}`}>{booking.status.toLowerCase()}</span></td><td>{formatRupees(booking.quote.totalPaise)}</td></tr>)}</tbody></table></div> : <p className="inline-state">No bookings have been made yet.</p>}</section>
    <section className="admin-section" aria-labelledby="audit-title"><div className="admin-section-heading"><div><p className="eyebrow">Accountability</p><h2 id="audit-title">Change history</h2></div><p>Every catalog and inventory update is recorded.</p></div>{data.entries.length ? <div className="audit-list">{data.entries.map((entry) => <details className="audit-entry" key={entry.id}><summary><span><strong>{entry.action}</strong> · {entry.entityId}</span><time dateTime={entry.createdAt}>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(entry.createdAt))}</time></summary><div className="audit-content"><p>Actor: {entry.actorId}</p><div><strong>Before</strong><pre>{JSON.stringify(entry.beforeJson, null, 2) ?? "null"}</pre></div><div><strong>After</strong><pre>{JSON.stringify(entry.afterJson, null, 2) ?? "null"}</pre></div></div></details>)}</div> : <p className="inline-state">No admin changes recorded yet.</p>}</section>
  </div>;
}

