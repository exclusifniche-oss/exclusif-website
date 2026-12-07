import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { API_ORIGIN } from "@/services/api/config";

export type JarCookie = {
  v: string;
  e?: number;
};

export type Jar = Record<string, JarCookie>;

const JAR_VERSION = "1";
const SECURE_COOKIE_NAME = "__Host-hawili_sid";
const INSECURE_COOKIE_NAME = "hawili_sid";
export const JAR_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
const MAX_COOKIE_BYTES = 3800;

let warnedAboutSecret = false;
let processSecret: Buffer | null = null;

const encryptionKey = (): Buffer => {
  const configured = process.env.BFF_SESSION_SECRET;
  if (configured && configured.length >= 32) {
    return createHash("sha256").update(`bff-jar:v1|${configured}`).digest();
  }
  if (!processSecret) {
    processSecret = randomBytes(32);
  }
  if (!warnedAboutSecret) {
    warnedAboutSecret = true;
    console.error(
      "[bff] BFF_SESSION_SECRET is missing or shorter than 32 characters — using a per-process key; sessions will not survive a restart.",
    );
  }
  return processSecret;
};

export const normalizeHost = (host: string) =>
  host
    .trim()
    .toLowerCase()
    .replace(/:(443|80)$/, "");

const associatedData = (host: string) =>
  Buffer.from(`host:${normalizeHost(host)}`, "utf8");

export const jarCookieName = (secure: boolean) =>
  secure ? SECURE_COOKIE_NAME : INSECURE_COOKIE_NAME;

export type JarState = {
  present: boolean;
  jar: Jar;
};

export const readJar = (
  cookieHeader: string | null,
  secure: boolean,
  host: string,
): JarState => {
  const sealed = parseCookieHeader(cookieHeader).get(jarCookieName(secure));
  if (!sealed) return { present: false, jar: {} };
  return { present: true, jar: unseal(sealed, host) ?? {} };
};

export const sealJar = (jar: Jar, host: string): string => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(associatedData(host));
  const plaintext = Buffer.from(
    JSON.stringify({ v: JAR_VERSION, c: jar }),
    "utf8",
  );
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString(
    "base64url",
  );
};

const unseal = (sealed: string, host: string): Jar | null => {
  try {
    const raw = Buffer.from(sealed, "base64url");
    if (raw.length < 29) return null;
    const decipher = createDecipheriv(
      "aes-256-gcm",
      encryptionKey(),
      raw.subarray(0, 12),
    );
    decipher.setAAD(associatedData(host));
    decipher.setAuthTag(raw.subarray(12, 28));
    const plaintext = Buffer.concat([
      decipher.update(raw.subarray(28)),
      decipher.final(),
    ]);
    const parsed = JSON.parse(plaintext.toString("utf8")) as {
      v?: string;
      c?: Jar;
    };
    if (parsed.v !== JAR_VERSION || !parsed.c || typeof parsed.c !== "object")
      return null;
    return pruneExpired(parsed.c);
  } catch {
    return null;
  }
};

const pruneExpired = (jar: Jar): Jar => {
  const now = Math.floor(Date.now() / 1000);
  const kept: Jar = {};
  for (const [name, cookie] of Object.entries(jar)) {
    if (
      cookie &&
      typeof cookie.v === "string" &&
      (cookie.e === undefined || cookie.e > now)
    ) {
      kept[name] = cookie;
    }
  }
  return kept;
};

export const jarToCookieHeader = (jar: Jar): string =>
  Object.entries(jar)
    .map(([name, cookie]) => `${name}=${cookie.v}`)
    .join("; ");

export const jarXsrfToken = (jar: Jar): string | null => {
  const value = jar["XSRF-TOKEN"]?.v;
  if (!value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

export const applySetCookies = (jar: Jar, setCookieHeaders: string[]): Jar => {
  const next: Jar = { ...jar };
  const now = Math.floor(Date.now() / 1000);

  for (const header of setCookieHeaders) {
    const [pair, ...attributes] = header.split(";");
    const separator = pair.indexOf("=");
    if (separator <= 0) continue;
    const name = pair.slice(0, separator).trim();
    const value = pair.slice(separator + 1).trim();
    if (!name) continue;

    let expires: number | undefined;
    let maxAgeSeen = false;
    for (const attribute of attributes) {
      const [rawKey, ...rest] = attribute.split("=");
      const key = rawKey.trim().toLowerCase();
      const attributeValue = rest.join("=").trim();
      if (key === "max-age") {
        const seconds = Number(attributeValue);
        if (Number.isFinite(seconds)) {
          expires = now + seconds;
          maxAgeSeen = true;
        }
      } else if (key === "expires" && !maxAgeSeen) {
        const parsed = Date.parse(attributeValue);
        if (!Number.isNaN(parsed)) expires = Math.floor(parsed / 1000);
      }
    }

    if (
      value === "" ||
      value === "deleted" ||
      (expires !== undefined && expires <= now)
    ) {
      delete next[name];
    } else {
      next[name] =
        expires !== undefined ? { v: value, e: expires } : { v: value };
    }
  }

  return next;
};

export const jarSetCookieHeader = (
  jar: Jar,
  secure: boolean,
  host: string,
): string => {
  const name = jarCookieName(secure);
  const flags = `Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
  if (Object.keys(jar).length === 0) {
    return `${name}=; Max-Age=0; ${flags}`;
  }
  const sealed = sealJar(jar, host);
  if (sealed.length + name.length + 80 > MAX_COOKIE_BYTES) {
    console.error(
      `[bff] session jar too large (${sealed.length} bytes) — clearing it.`,
    );
    return `${name}=; Max-Age=0; ${flags}`;
  }
  return `${name}=${sealed}; Max-Age=${JAR_MAX_AGE_SECONDS}; ${flags}`;
};

export const parseCookieHeader = (
  cookieHeader: string | null,
): Map<string, string> => {
  const cookies = new Map<string, string>();
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator <= 0) continue;
    const name = part.slice(0, separator).trim();
    if (name && !cookies.has(name)) {
      cookies.set(name, part.slice(separator + 1).trim());
    }
  }
  return cookies;
};

const isSessionCookieName = (name: string) => {
  const pinned = process.env.BFF_LARAVEL_SESSION_COOKIE;
  return pinned
    ? name === pinned
    : /^[a-z0-9][a-z0-9_-]*[-_]session$/i.test(name);
};

export const isLaravelCookieName = (name: string) =>
  name === "XSRF-TOKEN" ||
  isSessionCookieName(name) ||
  /^remember_[a-z0-9_]+_[0-9a-f]{40}$/.test(name);

export const hasSessionCookie = (jar: Jar) =>
  Object.keys(jar).some(isSessionCookieName);

export const legacyCookieDomain = (): string | null => {
  const configured = process.env.BFF_LEGACY_COOKIE_DOMAIN;
  if (configured !== undefined) {
    return configured.trim().replace(/^\./, "").toLowerCase() || null;
  }
  try {
    const labels = new URL(API_ORIGIN).hostname.toLowerCase().split(".");
    const isIp = labels.every((label) => /^\d+$/.test(label));
    return !isIp && labels.length >= 3 ? labels.slice(1).join(".") : null;
  } catch {
    return null;
  }
};

const isLocalHostname = (hostname: string) =>
  hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";

export const hostMayHoldLegacyCookies = (host: string) => {
  const hostname = normalizeHost(host).replace(/:\d+$/, "");
  const domain = legacyCookieDomain();
  if (domain && (hostname === domain || hostname.endsWith(`.${domain}`))) {
    return true;
  }
  return isLocalHostname(hostname);
};

export const legacyLaravelCookies = (cookieHeader: string | null): Jar => {
  const adopted: Jar = {};
  for (const [name, value] of parseCookieHeader(cookieHeader)) {
    if (isLaravelCookieName(name) && value) adopted[name] = { v: value };
  }
  return adopted;
};

export const legacyCookieDeletions = (
  names: string[],
  host: string,
): string[] => {
  const hostname = normalizeHost(host).replace(/:\d+$/, "");
  const domain = legacyCookieDomain();
  const underDomain =
    domain !== null && (hostname === domain || hostname.endsWith(`.${domain}`));
  const deletions: string[] = [];
  for (const name of names) {
    deletions.push(`${name}=; Max-Age=0; Path=/`);
    if (underDomain)
      deletions.push(`${name}=; Max-Age=0; Path=/; Domain=${domain}`);
  }
  return deletions;
};

export const legacyAdoptionOpen = (now = Date.now()) => {
  const until = Date.parse(
    process.env.BFF_LEGACY_ADOPTION_UNTIL ?? "2026-12-31T23:59:59Z",
  );
  return Number.isNaN(until) ? false : now <= until;
};

export const oauthNonceCookieName = (secure: boolean) =>
  secure ? "__Host-hawili_oauth" : "hawili_oauth";

export const OAUTH_NONCE_MAX_AGE_SECONDS = 10 * 60;

export const oauthNonceSetCookie = (secure: boolean) =>
  `${oauthNonceCookieName(secure)}=${randomBytes(16).toString("base64url")}; Max-Age=${OAUTH_NONCE_MAX_AGE_SECONDS}; Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;

export const oauthNonceClearCookie = (secure: boolean) =>
  `${oauthNonceCookieName(secure)}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
