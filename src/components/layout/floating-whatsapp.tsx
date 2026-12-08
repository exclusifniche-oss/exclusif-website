"use client";

import { usePathname } from "next/navigation";
import Box from "@mui/material/Box";
import { WhatsAppIcon } from "@/components/ui/icons";
import { useWhatsApp, useWhatsAppPage } from "@/features/whatsapp/use-whatsapp";
import { generalMessage, WHATSAPP_WORDS } from "@/features/whatsapp/whatsapp";
import { WHATSAPP_FLOAT_HIDDEN_ON, WHATSAPP_GENERAL_TOPIC, WHATSAPP_LANGUAGE } from "@/constants/whatsapp";
import { brand, easeCss } from "@/theme/tokens";

/**
 * The round WhatsApp button, bottom-right on every page but checkout and the
 * order confirmation (which has its own "Confirm your order on WhatsApp"). On a
 * fragrance page it sends that fragrance's message; elsewhere a general
 * question. Hidden when the shop has no phone labelled WhatsApp in Hawili.
 */
export const FloatingWhatsApp = () => {
  const pathname = usePathname() ?? "";
  const { number, open, shopName } = useWhatsApp();
  const page = useWhatsAppPage();

  if (
    !number ||
    WHATSAPP_FLOAT_HIDDEN_ON.includes(pathname) ||
    pathname.startsWith("/order-confirmation")
  ) {
    return null;
  }
  const onProduct = page.message !== null && pathname.startsWith("/fragrance/");

  return (
    <Box
      component="button"
      type="button"
      onClick={() =>
        onProduct && page.message
          ? open(page.message, page.click ?? {}, page.analytics)
          : open(generalMessage(shopName, WHATSAPP_GENERAL_TOPIC[WHATSAPP_LANGUAGE], WHATSAPP_LANGUAGE), {})
      }
      aria-label={onProduct ? WHATSAPP_WORDS[WHATSAPP_LANGUAGE].floatProduct : WHATSAPP_WORDS[WHATSAPP_LANGUAGE].floatGeneral}
      sx={{
        position: "fixed",
        right: { xs: 16, md: 28 },
        // On phones the fragrance page's sticky add-to-bag bar sits at the bottom.
        bottom: { xs: onProduct ? 88 : 16, md: 28 },
        zIndex: 30,
        width: 52,
        height: 52,
        p: 0,
        border: 0,
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: brand.ink,
        color: brand.ivory,
        boxShadow: "0 10px 30px rgba(20,17,15,0.18)",
        transition: `background-color .4s ${easeCss}, transform .4s ${easeCss}`,
        "&:hover": { bgcolor: brand.cognac, transform: "translateY(-2px)" },
      }}
    >
      <WhatsAppIcon size={22} strokeWidth={1.5} aria-hidden />
    </Box>
  );
};
