import type { Metadata } from "next";
import { OrderDetailClient } from "@/features/account/order-detail-client";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

export default async function AccountOrderPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  return <OrderDetailClient orderNumber={decodeURIComponent(orderNumber)} />;
}
