import type { BotGuardPayload } from "@/components/bot-guard";
import { API_ENDPOINTS } from "@/services/api/endpoints";
import { apiClient } from "@/services/api/client";
import { accessQuery, type OrderAccess } from "@/services/orders/order.service";

/**
 * Pay first, then show it (HawiliERP, where the business turned on "Shoppers
 * pay first and send proof"): the shopper pays by bank or mobile money, then
 * sends how, the reference and/or a photo of the receipt, and the amount.
 * Sending records nothing — staff approve it in HawiliERP, and that is what
 * records the payment. Shapes follow ShopperPaymentConfirmationResource.
 */

export type PaymentConfirmationStatus = "pending" | "approved" | "rejected";

export type PaymentConfirmation = {
  id: number;
  status: PaymentConfirmationStatus;
  method: string;
  reference: string | null;
  /** TZS, as the shopper said they paid. */
  amount: number;
  submittedAt: string | null;
  reviewedAt: string | null;
  /** Why it was turned down, written for the shopper; null otherwise. */
  reason: string | null;
  /** TZS the business found, once approved; null before. */
  amountReceived: number | null;
};

export type OrderPayments = {
  orderNumber: string;
  /** The order's status now — a thank-you page holds the one it had at checkout. Null from an older server. */
  orderStatus: string | null;
  /** TZS the order still owes. */
  outstanding: number;
  /** Newest first. */
  confirmations: PaymentConfirmation[];
};

/** What the shopper fills in; `proof` is the already-optimised file. */
export type PaymentProofInput = {
  method: string;
  reference: string;
  /** TZS. */
  amount: number;
  note: string;
  proof: File | null;
  /** A guest's way into the order: its key from checkout, or its email. */
  access?: OrderAccess;
};

type Raw = Record<string, unknown>;

const asNumber = (value: unknown): number => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const asNumberOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const asTextOrNull = (value: unknown): string | null =>
  typeof value === "string" ? value : value === null || value === undefined ? null : String(value);

const STATUSES: PaymentConfirmationStatus[] = ["pending", "approved", "rejected"];

export const normalizePaymentConfirmation = (raw: Raw | null | undefined): PaymentConfirmation => {
  const status = STATUSES.find((s) => s === raw?.status) ?? "pending";
  return {
    id: asNumber(raw?.id),
    status,
    method: asTextOrNull(raw?.method) ?? "",
    reference: asTextOrNull(raw?.reference),
    amount: asNumber(raw?.amount),
    submittedAt: asTextOrNull(raw?.submittedAt),
    reviewedAt: asTextOrNull(raw?.reviewedAt),
    reason: asTextOrNull(raw?.reason),
    amountReceived: asNumberOrNull(raw?.amountReceived),
  };
};

export const normalizeOrderPayments = (raw: Raw | null | undefined, orderNumber: string): OrderPayments => ({
  orderNumber: asTextOrNull(raw?.orderNumber) ?? orderNumber,
  orderStatus: asTextOrNull(raw?.orderStatus),
  outstanding: Math.max(0, asNumber(raw?.outstanding)),
  confirmations: Array.isArray(raw?.confirmations)
    ? (raw.confirmations as unknown[])
        .filter((item): item is Raw => Boolean(item) && typeof item === "object")
        .map(normalizePaymentConfirmation)
    : [],
});

/**
 * The multipart body: blanks left out (the server needs a reference OR a
 * proof, not empty strings), the amount in TZS, and the bot-guard fields the
 * backend's honeypot checks.
 */
export const buildProofFormData = (input: PaymentProofInput, guard: BotGuardPayload): FormData => {
  const body = new FormData();
  body.append("method", input.method.trim());
  const reference = input.reference.trim();
  if (reference) body.append("reference", reference);
  body.append("amount", String(input.amount));
  const note = input.note.trim();
  if (note) body.append("note", note);
  if (input.proof) body.append("proof", input.proof, input.proof.name);
  for (const [field, value] of Object.entries(accessQuery(input.access))) if (value) body.append(field, value);
  for (const [field, value] of Object.entries(guard)) body.append(field, String(value));
  return body;
};

/** A photo on a slow phone line takes longer than the usual 15 s. */
const UPLOAD_TIMEOUT_MS = 120_000;

export const paymentConfirmationService = {
  /** What was sent for this order and what it still owes. A guest passes the order's key or email. */
  async list(orderNumber: string, access?: OrderAccess): Promise<OrderPayments> {
    const response = await apiClient.get<{ data: Raw }>(API_ENDPOINTS.orders.paymentConfirmations(orderNumber), {
      query: accessQuery(access),
    });
    return normalizeOrderPayments(response?.data, orderNumber);
  },

  /**
   * Sent without an Idempotency-Key: a multipart body differs on every try
   * (its boundary), so a retried key would be refused; the server already
   * treats the same reference sent twice as one.
   */
  async submit(orderNumber: string, input: PaymentProofInput, guard: BotGuardPayload): Promise<PaymentConfirmation> {
    const response = await apiClient.post<{ data: Raw }>(
      API_ENDPOINTS.orders.paymentConfirmations(orderNumber),
      buildProofFormData(input, guard),
      { timeoutMs: UPLOAD_TIMEOUT_MS },
    );
    return normalizePaymentConfirmation(response?.data);
  },
};
