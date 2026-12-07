import type { Metadata } from "next";
import { WishlistClient } from "@/features/wishlist/wishlist-client";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false, follow: true } };

export default function WishlistPage() {
  return <WishlistClient />;
}
