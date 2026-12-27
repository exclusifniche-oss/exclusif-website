import type { SizeOption } from "@/features/catalog/types";

/**
 * What a bottle size is called when nothing says what it is: the catalogue's
 * list carries no specifications, so until a product's detail is read its
 * size is only this stand-in (SizeOption.placeholder). It may show on a
 * card, but never as a size in a title, a bag line or an order (2026-12-27).
 */
export const ONE_SIZE = "One size";

/** A size as a shopper, a bag line or a message should read it: "" for the stand-in. */
export const sizeText = (size: Pick<SizeOption, "label" | "placeholder">): string =>
  size.placeholder ? "" : size.label;

/** An order line's size as sent to HawiliERP: left out rather than the stand-in (bags kept from before included). */
export const orderVariantLabel = (label: string | null | undefined): string | undefined => {
  const text = label?.trim();
  return text && text !== ONE_SIZE ? text : undefined;
};
