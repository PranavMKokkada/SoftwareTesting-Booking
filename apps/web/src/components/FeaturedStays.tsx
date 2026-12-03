"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { HotelSearchResultDto } from "@/lib/api";
import { addDays, apiFetch } from "@/lib/api";
import { HotelCard } from "@/components/HotelCard";

export function FeaturedStays() {
  const [stays, setStays] = useState<HotelSearchResultDto[]>([]);
  const [message, setMessage] = useState("");
  const today = new Date();
  const currentDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const checkIn = addDays(currentDate, 3);
  const checkOut = addDays(checkIn, 2);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ checkIn, checkOut, guests: "2", rooms: "1", pageSize: "3" });
    apiFetch<{ results: HotelSearchResultDto[] }>(`/hotels?${query}`, { signal: controller.signal })
      .then((response) => setStays(response.results.slice(0, 3)))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setMessage(error instanceof Error ? error.message : "Stays could not be loaded.");
      });
    return () => controller.abort();
  }, [checkIn, checkOut]);

  if (message) return <div className="inline-state"><p role="status">{message}</p><Link className="text-link" href="/search">Search all stays <span aria-hidden="true">↗</span></Link></div>;
  if (!stays.length) return <p className="loading-line" role="status">Looking for available stays…</p>;
  return <div className="hotel-grid">{stays.map((stay) => <HotelCard key={stay.roomTypeId} stay={stay} checkIn={checkIn} checkOut={checkOut} guests={2} rooms={1} />)}</div>;
}
