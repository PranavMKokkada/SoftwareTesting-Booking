import { Suspense } from "react";
import { HotelDetails } from "@/components/HotelDetails";

export default async function HotelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Suspense fallback={<div className="page-width loading-panel" role="status">Loading stay details…</div>}><HotelDetails hotelId={id} /></Suspense>;
}
