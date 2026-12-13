"use client";

import NextLink from "next/link";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { FOOTER_NAV } from "@/components/layout/nav-links";
import { InstagramIcon, MailIcon, MapPinIcon, PhoneIcon, TikTokIcon, WhatsAppIcon } from "@/components/ui/icons";
import { ActionLink, Eyebrow, Wordmark } from "@/components/ui/primitives";
import { NewsletterForm } from "@/components/newsletter-form";
import { CookieSettingsLink } from "@/components/cookie-settings-link";
import { SITE } from "@/constants/site";
import { useSiteSettings } from "@/providers/settings-provider";
import { whatsappLink } from "@/utils/whatsapp";
import { alpha, brand } from "@/theme/tokens";

const contactLinkSx = {
  display: "flex",
  alignItems: "center",
  gap: 1,
  color: alpha.ivory70,
  fontSize: 14,
  "&:hover": { color: brand.cognacLight },
} as const;

/** cookieSettings: the build measures visits (GA4 / Meta Pixel), so a visitor can change their answer. */
export const SiteFooter = ({ cookieSettings = false }: { cookieSettings?: boolean }) => {
  const { brand: brandSettings, siteName, phoneNumber, whatsappNumber, emailAddress, socialLinks } =
    useSiteSettings();
  const tiktok = socialLinks.find((s) => s.platform.toLowerCase().includes("tiktok"));
  const instagram = socialLinks.find((s) => s.platform.toLowerCase().includes("instagram"));

  return (
    <Box component="footer" sx={{ bgcolor: brand.ink, color: brand.ivory }}>
      <Box sx={{ mx: "auto", maxWidth: 1440, px: { xs: 2.5, md: 4 }, py: { xs: 7, md: 10 } }}>
        <Box
          sx={{
            display: "grid",
            gap: 6,
            gridTemplateColumns: { xs: "1fr", lg: "1.3fr 2fr 1.3fr" },
          }}
        >
          <Box>
            <Wordmark size={19} color={brand.ivory} />
            <Typography
              sx={{
                mt: 2.5,
                maxWidth: 320,
                fontFamily: "var(--font-cormorant), serif",
                fontSize: 21,
                lineHeight: 1.35,
                color: alpha.ivory80,
              }}
            >
              {brandSettings.tagline || SITE.tagline}
            </Typography>
            <Box sx={{ mt: 3 }}>
              <ActionLink href="/shop" tone="light">
                Explore the collection
              </ActionLink>
            </Box>
          </Box>

          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 3 }}>
            {FOOTER_NAV.map((group) => (
              <Box key={group.title}>
                <Eyebrow small sx={{ color: alpha.ivory50 }}>
                  {group.title}
                </Eyebrow>
                <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 2, display: "grid", gap: 1.25 }}>
                  {group.links.map((link) => (
                    <li key={link.label}>
                      <Box
                        component={NextLink}
                        href={link.href}
                        sx={{ fontSize: 14, color: alpha.ivory80, "&:hover": { color: brand.cognacLight } }}
                      >
                        {link.label}
                      </Box>
                    </li>
                  ))}
                </Box>
              </Box>
            ))}
          </Box>

          <Box>
            <Eyebrow small sx={{ color: alpha.ivory50 }}>
              Be the first to know
            </Eyebrow>
            <Typography sx={{ mt: 1.5, fontSize: 14, color: alpha.ivory70 }}>
              New arrivals, rare batches and quiet invitations.
            </Typography>
            <NewsletterForm variant="dark" />
          </Box>
        </Box>

        <Box
          sx={{
            mt: 7,
            pt: 4,
            borderTop: `1px solid ${alpha.ivory15}`,
            display: "grid",
            gap: 3,
            gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "repeat(4, 1fr)" },
          }}
        >
          {phoneNumber ? (
            <Box component="a" href={`tel:${phoneNumber.replace(/\s/g, "")}`} sx={contactLinkSx}>
              <PhoneIcon size={16} strokeWidth={1.5} /> {phoneNumber}
            </Box>
          ) : null}
          {whatsappNumber ? (
            <Box component="a" href={whatsappLink(whatsappNumber)} target="_blank" rel="noreferrer" sx={contactLinkSx}>
              <WhatsAppIcon size={16} strokeWidth={1.5} /> WhatsApp
            </Box>
          ) : null}
          {emailAddress ? (
            <Box component="a" href={`mailto:${emailAddress}`} sx={contactLinkSx}>
              <MailIcon size={16} strokeWidth={1.5} /> {emailAddress}
            </Box>
          ) : null}
          {instagram || tiktok ? (
            <Box sx={{ display: "flex", gap: 3 }}>
              {instagram ? (
                <Box component="a" href={instagram.url} target="_blank" rel="noreferrer" sx={contactLinkSx}>
                  <InstagramIcon size={16} /> Instagram
                </Box>
              ) : null}
              {tiktok ? (
                <Box component="a" href={tiktok.url} target="_blank" rel="noreferrer" sx={contactLinkSx}>
                  <TikTokIcon size={16} /> TikTok
                </Box>
              ) : null}
            </Box>
          ) : null}
        </Box>

        <Box
          sx={{
            mt: 4,
            pt: 3,
            borderTop: `1px solid ${alpha.ivory15}`,
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            justifyContent: "space-between",
            gap: 1.5,
            fontSize: 12,
            color: alpha.ivory50,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <MapPinIcon size={14} strokeWidth={1.5} /> {SITE.city}
          </Box>
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: { xs: 1.5, sm: 3 } }}>
            {cookieSettings ? <CookieSettingsLink /> : null}
            <Box component="span">
              © {new Date().getFullYear()} {siteName}. All rights reserved.
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
};
