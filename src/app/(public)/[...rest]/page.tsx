import { notFound } from "next/navigation";

/** Unknown URLs land here so the 404 renders inside the shop's header and footer. */
export default function CatchAll() {
  notFound();
}
