/**
 * Looks like a phone number: 7 to 15 digits, an optional leading +, and
 * spaces, dashes, dots or brackets between them — the server's PhoneNumber
 * rule. An email autofilled into the phone box became a customer's "phone"
 * (2026-10-31).
 */
export const isPhoneNumber = (value: string): boolean =>
  /^\+?\d{7,15}$/.test(value.replace(/[\s\-.()]/g, ""));

export const PHONE_HINT =
  "Enter a phone number, such as 0712 345 678 or +255 712 345 678.";
