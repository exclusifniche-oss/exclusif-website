import { headers } from "next/headers";
import { SITE } from "@/constants/site";

export const getRequestOrigin = async (): Promise<string> => {
  try {
    const incoming = await headers();
    const host = incoming.get("x-forwarded-host") ?? incoming.get("host");
    if (host) {
      const proto =
        incoming.get("x-forwarded-proto") ??
        (host.startsWith("localhost") || host.startsWith("127.")
          ? "http"
          : "https");
      return `${proto}://${host}`;
    }
  } catch {}
  return SITE.url;
};
