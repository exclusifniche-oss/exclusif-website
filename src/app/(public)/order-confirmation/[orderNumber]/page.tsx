import type { Metadata } from "next";
import { OrderConfirmationClient } from "@/features/orders/order-confirmation-client";

export const metadata: Metadata = { title: "Order received", robots: { index: false, follow: false } };

type Props = { params: Promise<{ orderNumber: string }> };

export default async function OrderConfirmationPage({ params }: Props) {
  const { orderNumber } = await params;
  return <OrderConfirmationClient orderNumber={decodeURIComponent(orderNumber)} />;
}
