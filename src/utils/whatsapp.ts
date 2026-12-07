/** A wa.me link to the number (any format), optionally with a prefilled message. */
export const whatsappLink = (number: string, message?: string) => {
  let digits = number.replace(/\D/g, "");
  // A local Tanzanian number (07…) → international (2557…).
  if (digits.startsWith("0")) digits = `255${digits.slice(1)}`;
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
};
