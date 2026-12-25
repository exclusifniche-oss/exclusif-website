import { createHmac, timingSafeEqual } from "node:crypto";

/** How old a refresh request may be (clock drift + a slow network). */
export const MAX_AGE_SECONDS = 300;

/**
 * Hawili's signature on "refresh your cache" (App\Support\StorefrontRevalidation):
 * HMAC-SHA256 of "<timestamp>.<domain>" with the shared secret.
 */
export const signRevalidation = (
  secret: string,
  timestamp: string,
  domain: string,
): string =>
  createHmac("sha256", secret).update(`${timestamp}.${domain}`).digest("hex");

export const verifyRevalidation = ({
  secret,
  timestamp,
  domain,
  signature,
  nowSeconds = Math.floor(Date.now() / 1000),
}: {
  secret: string | undefined;
  timestamp: string | null;
  domain: string;
  signature: string | null;
  nowSeconds?: number;
}): boolean => {
  if (!secret || !timestamp || !signature || !domain) return false;
  const at = Number(timestamp);
  if (!Number.isFinite(at) || Math.abs(nowSeconds - at) > MAX_AGE_SECONDS) {
    return false;
  }
  const expected = Buffer.from(signRevalidation(secret, timestamp, domain));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
};
