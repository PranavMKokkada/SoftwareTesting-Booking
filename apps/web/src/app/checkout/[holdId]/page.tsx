import { HoldCheckout } from "@/components/HoldCheckout";

export default async function HoldCheckoutPage({ params }: { params: Promise<{ holdId: string }> }) {
  const { holdId } = await params;
  return <HoldCheckout holdId={holdId} />;
}
