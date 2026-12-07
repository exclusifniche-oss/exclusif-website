/**
 * PLACEHOLDER delivery areas and fees, from the approved prototype — the
 * owner has not confirmed the real ones yet. HawiliERP has no delivery zones
 * (backend item B3); once it does, these come from the API and this file goes.
 * Until then the fee is shown to the shopper as an estimate and confirmed on
 * the call: it is NOT part of the order HawiliERP records.
 */
export type DeliveryZone = { id: string; label: string; fee: number; note: string };

export const DELIVERY_ZONES: DeliveryZone[] = [
  { id: "city-centre", label: "Dar es Salaam – City Centre", fee: 8000, note: "Same day" },
  { id: "masaki", label: "Masaki & Oyster Bay", fee: 10000, note: "Same day" },
  { id: "mikocheni", label: "Mikocheni & Mbezi", fee: 12000, note: "Same day" },
  { id: "kigamboni", label: "Kigamboni", fee: 15000, note: "Next day" },
  { id: "regions", label: "Other regions by courier", fee: 25000, note: "2–4 days" },
];

export const zoneById = (id: string | null | undefined) => DELIVERY_ZONES.find((z) => z.id === id);
