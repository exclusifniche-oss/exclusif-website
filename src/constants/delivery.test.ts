import { describe, expect, it } from "vitest";
import {
  DELIVERY_AREAS,
  TO_BE_CONFIRMED,
  deliveryAreaById,
  deliveryAreaHint,
  deliveryCostText,
  deliveryNote,
  deliveryTimeText,
  type DeliveryArea,
} from "./delivery";

const tzs = (n: number) => `TZS ${n.toLocaleString("en-US")}`;

describe("delivery areas", () => {
  it("claims no time or price the owner has not confirmed", () => {
    expect(DELIVERY_AREAS.length).toBeGreaterThan(0);
    for (const area of DELIVERY_AREAS) {
      expect(area.time).toBeNull();
      expect(area.cost).toBeNull();
      expect(deliveryTimeText(area)).toBe(TO_BE_CONFIRMED);
      expect(deliveryCostText(area, tzs)).toBe(TO_BE_CONFIRMED);
      expect(deliveryAreaHint(area, tzs)).toBe(TO_BE_CONFIRMED);
    }
  });

  it("has one row per id", () => {
    const ids = DELIVERY_AREAS.map((area) => area.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(deliveryAreaById("kigamboni")?.area).toBe("Kigamboni");
    expect(deliveryAreaById("nowhere")).toBeUndefined();
  });

  it("shows a confirmed row as it is, free as Free", () => {
    const confirmed: DeliveryArea = {
      id: "x",
      area: "X",
      time: "Same day",
      cost: 8000,
    };
    expect(deliveryAreaHint(confirmed, tzs)).toBe("Same day · TZS 8,000");
    expect(deliveryCostText({ ...confirmed, cost: 0 }, tzs)).toBe("Free");
    expect(deliveryAreaHint({ ...confirmed, time: null }, tzs)).toBe(
      `${TO_BE_CONFIRMED} · TZS 8,000`,
    );
  });

  it("names the area on the order", () => {
    expect(deliveryNote(DELIVERY_AREAS[0])).toBe(
      "Delivery area: Dar es Salaam – City Centre",
    );
  });
});
