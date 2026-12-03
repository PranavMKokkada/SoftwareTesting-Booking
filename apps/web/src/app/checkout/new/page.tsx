import { Suspense } from "react";
import { CheckoutStart } from "@/components/CheckoutStart";

export default function NewCheckoutPage() {
  return <Suspense fallback={<div className="page-width loading-panel" role="status">Preparing checkout…</div>}><CheckoutStart /></Suspense>;
}
