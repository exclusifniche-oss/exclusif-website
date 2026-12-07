"use client";

import { usePathname } from "next/navigation";
import Box from "@mui/material/Box";
import { WhatsAppIcon } from "@/components/ui/icons";
import { useSiteSettings } from "@/providers/settings-provider";
import { whatsappLink } from "@/utils/whatsapp";
import { brand, easeCss } from "@/theme/tokens";

// The fragrance page has its own "Ask a fragrance advisor" link, and on
// phones its sticky add-to-bag bar sits where this button would.
const HIDDEN_ON = ["/cart", "/order-confirmation", "/fragrance/"];

export const FloatingWhatsApp = () => {
  const pathname = usePathname();
  const { whatsappNumber } = useSiteSettings();
  if (!whatsappNumber || HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;

  return (
    <Box
      component="a"
      href={whatsappLink(whatsappNumber, "Hello Exclusif, I would like some advice on a fragrance.")}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat with us on WhatsApp"
      sx={{
        position: "fixed",
        right: { xs: 16, md: 28 },
        bottom: { xs: 16, md: 28 },
        zIndex: 30,
        width: 52,
        height: 52,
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
      <WhatsAppIcon size={22} strokeWidth={1.5} />
    </Box>
  );
};
