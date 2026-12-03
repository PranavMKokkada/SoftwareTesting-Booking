import type { QuoteDto } from "@hotel/contracts";
import { formatRupees } from "@/lib/api";

export function BookingReceipt({ quote, rooms, nights }: { quote: QuoteDto; rooms: number; nights: number }) {
  return (
    <section className="receipt-card" aria-labelledby="receipt-title">
      <h2 id="receipt-title">Price breakdown</h2>
      <div className="receipt-line"><span>{nights} {nights === 1 ? "night" : "nights"} · {rooms} {rooms === 1 ? "room" : "rooms"}</span><span>{formatRupees(quote.subtotalPaise)}</span></div>
      {quote.discountPaise > 0 && <div className="receipt-line receipt-discount"><span>{quote.couponCode ?? "Discount"}</span><span>−{formatRupees(quote.discountPaise)}</span></div>}
      <div className="receipt-line"><span>Demo service fee <span className="fee-info">ⓘ<span className="tooltip-text">A demonstration fee for this coursework app. It is not a tax.</span></span></span><span>{formatRupees(quote.serviceFeePaise)}</span></div>
      <div className="receipt-total"><strong>Total</strong><strong>{formatRupees(quote.totalPaise)}</strong></div>
      <p className="field-help">All amounts are shown in Indian rupees. No real payment is processed.</p>
    </section>
  );
}
