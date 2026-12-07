import type { Metadata } from "next";
import { CartClient } from "@/features/cart/cart-client";
import { buildMetadata } from "@/lib/metadata";

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({ title: "Your bag", path: "/cart", noIndex: true });

export default function CartPage() {
  return <CartClient />;
}
