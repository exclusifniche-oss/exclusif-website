/**
 * Where we deliver, how long it takes and what it costs: the ONE list read by
 * the delivery table (/policies#delivery) and the checkout's area picker.
 *
 * Nothing here is confirmed yet, so every time and cost is null and reads
 * "To be confirmed". Fill a row in only with what the owner has confirmed.
 * A cost is shown, never added to the order: HawiliERP does not charge it
 * (that needs its Delivery zones), so the total the shopper sees stays the
 * total HawiliERP records, and delivery is settled on the confirmation call.
 */
export type DeliveryArea = {
  id: string;
  area: string;
  /** e.g. "Same day"; null until confirmed. */
  time: string | null;
  /** TZS; 0 = free; null until confirmed. */
  cost: number | null;
};

export const TO_BE_CONFIRMED = "To be confirmed";

export const DELIVERY_AREAS: readonly DeliveryArea[] = [
  {
    id: "city-centre",
    area: "Dar es Salaam – City Centre",
    time: null,
    cost: null,
  },
  { id: "masaki", area: "Masaki & Oyster Bay", time: null, cost: null },
  { id: "mikocheni", area: "Mikocheni & Mbezi", time: null, cost: null },
  { id: "kigamboni", area: "Kigamboni", time: null, cost: null },
  { id: "regions", area: "Other regions by courier", time: null, cost: null },
];

export const deliveryAreaById = (id: string | null | undefined) =>
  DELIVERY_AREAS.find((area) => area.id === id);

export const deliveryTimeText = (area: DeliveryArea) =>
  area.time ?? TO_BE_CONFIRMED;

export const deliveryCostText = (
  area: DeliveryArea,
  format: (tzs: number) => string,
) =>
  area.cost === null
    ? TO_BE_CONFIRMED
    : area.cost === 0
      ? "Free"
      : format(area.cost);

/** The line under an area in the checkout's picker. */
export const deliveryAreaHint = (
  area: DeliveryArea,
  format: (tzs: number) => string,
) =>
  area.time === null && area.cost === null
    ? TO_BE_CONFIRMED
    : `${deliveryTimeText(area)} · ${deliveryCostText(area, format)}`;

/** What reaches the order in HawiliERP (shown there as its delivery notes). */
export const deliveryNote = (area: DeliveryArea) =>
  `Delivery area: ${area.area}`;
