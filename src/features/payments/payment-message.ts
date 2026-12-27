/**
 * The payment form's one box (2026-12-27): the shopper pastes the message
 * their bank or mobile money sent after paying, or types its code, and the
 * form reads from it the transaction code and — where it says — who carried
 * the money. Plain functions, the same in the Exclusif storefront. The shop
 * still checks every payment by hand; a code read wrongly costs a look, not
 * money.
 */

/** The services a Tanzanian payment message names, and how to spot each. */
const PROVIDERS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: "M-Pesa", pattern: /\bm[\s-]?pesa\b|\bvodacom\b/i },
  { label: "Mixx by Yas", pattern: /\bmixx\b|\btigo[\s-]?pesa\b|\byas\b/i },
  { label: "Airtel Money", pattern: /\bairtel\b/i },
  { label: "HaloPesa", pattern: /\bhalo[\s-]?pesa\b|\bhalotel\b/i },
  { label: "AzamPesa", pattern: /\bazam[\s-]?pesa\b/i },
  { label: "T-Pesa", pattern: /\bt[\s-]?pesa\b|\bttcl\b/i },
  { label: "CRDB", pattern: /\bcrdb\b|\bsimbanking\b/i },
  { label: "NMB", pattern: /\bnmb\b/i },
  { label: "NBC", pattern: /\bnbc\b/i },
  { label: "Selcom", pattern: /\bselcom\b/i },
  { label: "Equity", pattern: /\bequity\b/i },
  { label: "Stanbic", pattern: /\bstanbic\b/i },
  { label: "Exim", pattern: /\bexim\b/i },
  { label: "ABSA", pattern: /\babsa\b/i },
  { label: "DTB", pattern: /\bdtb\b/i },
  { label: "KCB", pattern: /\bkcb\b/i },
  { label: "Azania", pattern: /\bazania\b/i },
];

/** A code worth keeping has a digit in it ("Ref: Payment" is not a code). */
const hasDigit = (value: string) => /\d/.test(value);
const hasLetter = (value: string) => /[a-z]/i.test(value);

/** "TxnId: 123…", "Ref: AB12…", "Kumbukumbu no. …", "Muamala ID: MP2305…". */
const LABELLED =
  /\b(?:txn\s*id|trans(?:action)?\s*(?:id|no|ref)|tid|ref(?:erence)?(?:\s*(?:no|number|namba))?|kumbukumbu(?:\s*(?:no|namba))?|muamala(?:\s*(?:no|namba|id))?|receipt\s*(?:no|number)|risiti(?:\s*(?:no|namba))?)\b\s*[.:#-]?\s*([a-z0-9][a-z0-9./-]{3,38}[a-z0-9])/i;

/** M-Pesa's own: the code opens the message ("CL45HG7XYZ Confirmed." / "… Imethibitishwa."). */
const LEADING =
  /^\s*([A-Z0-9]{8,14})\s+(?:confirmed|imethibitishwa|imekamilika|imefanikiwa)\b/i;

/** Only the code was typed: one word of letters, digits, dots or dashes. */
const CODE_ONLY = /^[a-z0-9][a-z0-9./-]{2,99}$/i;

/** Last resort: a word of capitals AND digits, 8 to 20 long. */
const MIXED_WORD = /\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{8,20}\b/;

/**
 * The transaction code in what the shopper pasted or typed, or null when
 * none can be told apart (the whole text then still reaches the shop).
 */
export const findTransactionCode = (text: string): string | null => {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (CODE_ONLY.test(trimmed) && hasDigit(trimmed)) {
    return trimmed.toUpperCase();
  }
  const leading = LEADING.exec(trimmed)?.[1];
  if (leading && hasDigit(leading) && hasLetter(leading)) return leading;
  const labelled = LABELLED.exec(trimmed)?.[1];
  if (labelled && hasDigit(labelled)) return labelled;
  return MIXED_WORD.exec(trimmed)?.[0] ?? null;
};

const providersIn = (text: string) =>
  PROVIDERS.filter((provider) => provider.pattern.test(text));

const normalise = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * What the shopper paid with, read from their message: one of the shop's
 * own choices when exactly one fits (named in the message, or the same
 * service under the shop's name for it — "Vodacom M-Pesa" for "M-Pesa"),
 * else the service the message names when it names only one. Null when the
 * message names none, or more than one — the shopper then picks.
 */
export const findPaymentMethod = (
  text: string,
  choices: string[],
): string | null => {
  const message = normalise(text);
  if (!message) return null;
  const named = providersIn(text);
  const fitting = choices.filter((choice) => {
    const name = normalise(choice);
    if (name && ` ${message} `.includes(` ${name} `)) return true;
    return named.some((provider) => provider.pattern.test(choice));
  });
  if (fitting.length === 1) return fitting[0];
  if (fitting.length > 1) return null;
  return named.length === 1 ? named[0].label : null;
};

/**
 * What the one box sends: the code as the reference (or, when none was
 * found, the start of the text — the shop reads it either way), and the
 * whole message as the note, so the shop sees what the shopper saw. Just a
 * code typed goes as the reference alone.
 */
export const paymentFieldsFromMessage = (
  text: string,
  limits: { reference: number; note: number },
): { reference: string; note: string } => {
  const trimmed = text.trim();
  if (!trimmed) return { reference: "", note: "" };
  const code = findTransactionCode(trimmed);
  const reference = (code ?? trimmed).slice(0, limits.reference).trim();
  const typedOnlyTheCode = code !== null && code === trimmed.toUpperCase();
  return {
    reference,
    note: typedOnlyTheCode ? "" : trimmed.slice(0, limits.note),
  };
};
