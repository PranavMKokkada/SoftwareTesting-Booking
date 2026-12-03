import Link from "next/link";
import type { HotelSearchResultDto } from "@/lib/api";
import { formatRupees } from "@/lib/api";
import { HotelIllustration } from "@/components/HotelIllustration";

export function HotelCard({ stay, checkIn, checkOut, guests, rooms }: {
  stay: HotelSearchResultDto;
  checkIn: string;
  checkOut: string;
  guests: number;
  rooms: number;
}) {
  const query = new URLSearchParams({ roomTypeId: stay.roomTypeId, checkIn, checkOut, guests: String(guests), rooms: String(rooms) });
  return (
    <article className="hotel-card">
      <Link className="hotel-card-art-link" href={`/hotels/${encodeURIComponent(stay.hotelId)}?${query}`} aria-label={`View ${stay.hotelName} details. A stay, well considered.`}>
        <HotelIllustration seed={stay.hotelId} />
      </Link>
      <div className="hotel-card-body">
        <div className="hotel-title-line"><div><p className="hotel-city">{stay.city}</p><h3><Link href={`/hotels/${encodeURIComponent(stay.hotelId)}?${query}`}>{stay.hotelName}</Link></h3></div><span className="rating-pill" aria-label={`Guest rating ${stay.ratingDisplay}`}>★ {stay.ratingDisplay}</span></div>
        <p className="hotel-description">{stay.description}</p>
        <div className="hotel-room-line"><span>{stay.roomTypeName} · up to {stay.maxGuests} guests</span><span className="inventory-note">{stay.availableUnits} {stay.availableUnits === 1 ? "room" : "rooms"} left</span></div>
        <div className="hotel-card-bottom"><div><strong>{formatRupees(stay.nightlyRatePaise)}</strong><span> / night</span></div><Link className="text-link" href={`/hotels/${encodeURIComponent(stay.hotelId)}?${query}`}>View stay <span aria-hidden="true">↗</span></Link></div>
      </div>
    </article>
  );
}
