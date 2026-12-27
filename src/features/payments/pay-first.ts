import { ApiError } from "@/services/api/client";
import type { PaymentConfirmation } from "@/services/orders/payment-confirmation.service";
import type { PaymentMethod } from "@/types/content";

/**
 * Pay first, then send proof — the plain rules behind the checkout's "How to
 * pay" and the "Pay and confirm" panel, kept apart from the screens so they
 * can be tested.
 */

/** The "Paid with" choice that opens a free-text box. */
export const OTHER_METHOD = "__other__";

/** The business's providers as "Paid with" choices: each once, in its own order. */
export const paymentMethodChoices = (methods: PaymentMethod[]): string[] => {
  const seen = new Set<string>();
  const choices: string[] = [];
  for (const method of methods) {
    const provider = method.provider.trim();
    const key = provider.toLowerCase();
    if (!provider || seen.has(key)) continue;
    seen.add(key);
    choices.push(provider);
  }
  return choices;
};

/** A way to pay's second line: account name, and the branch for a bank. */
export const paymentMethodDetail = (method: PaymentMethod): string =>
  [method.accountName, method.kind === "bank" && method.branch ? `Branch: ${method.branch}` : ""]
    .filter(Boolean)
    .join(" · ");

/** The server's own threshold: below half a cent the order counts as paid. */
const PAID_BELOW = 0.005;

/** Whether what an order still owes counts as nothing, as the server counts it. */
export const isPaidUp = (outstanding: number): boolean => outstanding < PAID_BELOW;

export type PaymentPanelMode = "pay" | "history" | "closed" | "hidden";

/**
 * What an order's payment panel shows: the ways to pay and the form while
 * the order still owes money; only what was sent once it is paid; on a
 * cancelled or refunded order, only what was sent (and why it was turned
 * down) with no form, or nothing if nothing was sent; nothing anywhere while
 * pay-first is off.
 */
export const paymentPanelMode = ({
  payFirst,
  orderStatus,
  outstanding,
  sent,
}: {
  payFirst: boolean;
  orderStatus: string;
  outstanding: number;
  sent: number;
}): PaymentPanelMode => {
  if (!payFirst) return "hidden";
  if (orderStatus === "cancelled" || orderStatus === "refunded") return sent > 0 ? "closed" : "hidden";
  if (!isPaidUp(outstanding)) return "pay";
  return sent > 0 ? "history" : "hidden";
};

/** A typed amount ("385,000", "385000.50") as a number; NaN when it is not one. */
export const parseAmount = (text: string): number => {
  const cleaned = text.replace(/[,\s]/g, "");
  return /^\d+(\.\d{1,2})?$/.test(cleaned) ? Number(cleaned) : NaN;
};

/** What the amount box starts with: the TZS still owed, without needless decimals. */
export const amountText = (tzs: number): string => {
  const rounded = Math.round(Math.max(0, tzs) * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
};

/**
 * The form as the shopper fills it (2026-12-27): one box for the message
 * their bank or mobile money sent (or just its code), the method — read from
 * that message, or picked — the amount (what is owed, unless they say
 * otherwise) and whether a photo goes with it.
 */
export type ProofForm = {
  message: string;
  /** The method as it will be sent: read, picked, or typed under Other. */
  method: string;
  amount: string;
  hasProof: boolean;
};

export type ProofField = "message" | "method" | "amount" | "proof";

/** A picked choice as the method sent: Other is what was typed. */
export const chosenMethod = (form: { method: string; otherMethod: string }): string =>
  (form.method === OTHER_METHOD ? form.otherMethod : form.method).trim();

/** Limits as the server's SubmitPaymentConfirmationRequest sets them. */
export const PROOF_LIMITS = { method: 80, reference: 100, note: 500 } as const;

const NEED_MESSAGE_OR_PROOF = "Paste the payment message or type its code — or add a photo of the receipt.";

/** What still stops the form from being sent, field by field. */
export const proofFormProblems = (form: ProofForm): Partial<Record<ProofField, string>> => {
  const problems: Partial<Record<ProofField, string>> = {};
  if (!form.message.trim() && !form.hasProof) problems.message = NEED_MESSAGE_OR_PROOF;
  const method = form.method.trim();
  if (!method) problems.method = "Pick what you paid with.";
  else if (method.length > PROOF_LIMITS.method) problems.method = `Keep this under ${PROOF_LIMITS.method} characters.`;
  const amount = parseAmount(form.amount);
  if (!(amount > 0)) problems.amount = "Give the amount you paid, in TZS.";
  return problems;
};

/** "Not on our statement" → "Not on our statement." — so a sentence may follow it. */
export const asSentence = (text: string): string => {
  const trimmed = text.trim();
  return !trimmed || /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
};

/** A sent proof's standing, in the shopper's words. */
export const confirmationStatus = (
  item: Pick<PaymentConfirmation, "status" | "reason">,
): { label: string; tone: "muted" | "success" | "error"; reason: string | null } => {
  if (item.status === "approved") return { label: "Payment confirmed", tone: "success", reason: null };
  if (item.status === "rejected") return { label: "Not confirmed", tone: "error", reason: item.reason?.trim() || null };
  return { label: "Waiting to be checked", tone: "muted", reason: null };
};

/** The server's fields, as the form shows them: the reference and the note both come from the one box. */
const FORM_FIELDS: Record<string, ProofField> = {
  method: "method",
  reference: "message",
  note: "message",
  amount: "amount",
  proof: "proof",
};

/**
 * A failed send in plain words: the server's field messages beside their
 * fields, anything else (a closed or paid order, a link that no longer
 * opens it, too many tries) as one line.
 */
export const proofErrors = (error: unknown): { fields: Partial<Record<ProofField, string>>; form: string | null } => {
  if (!(error instanceof ApiError)) {
    return { fields: {}, form: "We could not send that just now. Please check your connection and try again." };
  }
  switch (error.status) {
    case 404:
      return {
        fields: {},
        form: "We could not find this order. Open it again from your order link, or with the email you gave at checkout — or message us and we will help.",
      };
    case 403:
      return { fields: {}, form: "This order belongs to another account. Sign in with the account that placed it." };
    case 413:
      return { fields: {}, form: "That file is too large to send. Choose a smaller photo, or a PDF under 3.5 MB." };
    case 429:
      return { fields: {}, form: "Too many tries for now. Please wait a few minutes and try again." };
    case 422: {
      const fields: Partial<Record<ProofField, string>> = {};
      const other: string[] = [];
      for (const [field, messages] of Object.entries(error.fieldErrors ?? {})) {
        const message = messages?.[0];
        if (!message) continue;
        const shown = FORM_FIELDS[field];
        if (shown) fields[shown] ??= message;
        else other.push(message);
      }
      const form = other.length ? other.join(" ") : Object.keys(fields).length ? null : error.message;
      return { fields, form };
    }
    default:
      return { fields: {}, form: "We could not send that just now. Please try again in a moment." };
  }
};
