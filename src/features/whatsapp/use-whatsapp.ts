"use client";

import { useCallback, useMemo } from "react";
import { create } from "zustand";
import { useSiteSettings } from "@/providers/settings-provider";
import {
  CLICK_DEDUPE_MS,
  clickKey,
  pickWhatsAppPhone,
  toWhatsAppNumber,
  whatsappUrl,
  type WhatsAppClick,
} from "@/features/whatsapp/whatsapp";

/**
 * The same design as the Zurie storefront's use-whatsapp.ts (2026-12-08):
 * the number from Hawili's contact settings (a phone labelled WhatsApp),
 * the chat opened first, the click then recorded in Hawili as an enquiry
 * (fire-and-forget) and sent to GA4 / the Meta Pixel as whatsapp_click.
 */
const CLICK_PATH = "/api/v1/storefront/enquiries/whatsapp";

type Analytics = {
  gtag?: (...args: unknown[]) => void;
  fbq?: (...args: unknown[]) => void;
};

/** What a page offers the floating button: its own product message. */
export const useWhatsAppPage = create<{
  message: string | null;
  click: WhatsAppClick | null;
  analytics: { name: string; price: number } | null;
  set: (
    message: string | null,
    click: WhatsAppClick | null,
    analytics: { name: string; price: number } | null,
  ) => void;
}>()((set) => ({
  message: null,
  click: null,
  analytics: null,
  set: (message, click, analytics) => set({ message, click, analytics }),
}));

const recent = new Map<string, number>();

const record = (click: WhatsAppClick) => {
  const key = clickKey(click);
  const now = Date.now();
  if ((recent.get(key) ?? 0) > now - CLICK_DEDUPE_MS) return;
  recent.set(key, now);
  try {
    void fetch(CLICK_PATH, {
      method: "POST",
      keepalive: true,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(click),
    }).catch(() => undefined);
  } catch {
    // Recording is best-effort.
  }
};

const track = (analytics: { name: string; price: number } | null) => {
  const w = window as unknown as Analytics;
  try {
    w.gtag?.(
      "event",
      "whatsapp_click",
      analytics ? { item_name: analytics.name, value: analytics.price, currency: "TZS" } : {},
    );
    w.fbq?.("trackCustom", "whatsapp_click", {
      content_name: analytics?.name,
      value: analytics?.price,
      currency: "TZS",
    });
  } catch {
    // Analytics never stands between a shopper and the chat.
  }
};

export const useWhatsApp = () => {
  const { contact, siteName } = useSiteSettings();
  const number = useMemo(
    () => toWhatsAppNumber(pickWhatsAppPhone(contact.phones)),
    [contact.phones],
  );

  const open = useCallback(
    (
      text: string,
      click: WhatsAppClick,
      analytics: { name: string; price: number } | null = null,
    ) => {
      if (!number) return;
      window.open(whatsappUrl(number, text), "_blank", "noopener,noreferrer");
      record({ ...click, message: text, pageUrl: window.location.href });
      track(analytics);
    },
    [number],
  );

  return { number, open, shopName: siteName };
};
