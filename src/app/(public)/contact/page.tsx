import type { Metadata } from "next";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { MailIcon, MapPinIcon, PhoneIcon, WhatsAppIcon } from "@/components/ui/icons";
import { Eyebrow, Frame } from "@/components/ui/primitives";
import { SITE } from "@/constants/site";
import { ContactForm } from "@/features/contact/contact-form";
import { buildMetadata } from "@/lib/metadata";
import { contentService } from "@/services/content/content.service";
import { whatsappLink } from "@/utils/whatsapp";
import { brand } from "@/theme/tokens";

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({ title: "Contact", description: "Write, call or WhatsApp us — we reply the same day.", path: "/contact" });

export default async function ContactPage() {
  const { contact, legal } = await contentService.getSettingsBundle();
  const whatsapp = contact.phones.find((p) => p.label.toLowerCase().includes("whatsapp")) ?? contact.phones[0];
  const cards = [
    whatsapp ? { icon: WhatsAppIcon, label: "WhatsApp", value: whatsapp.value, href: whatsappLink(whatsapp.value), external: true } : null,
    ...contact.phones
      .filter((p) => p !== whatsapp)
      .map((p) => ({ icon: PhoneIcon, label: p.label || "Phone", value: p.value, href: `tel:${p.value.replace(/\s/g, "")}`, external: false })),
    ...contact.emails.map((e) => ({ icon: MailIcon, label: e.label || "Email", value: e.value, href: `mailto:${e.value}`, external: false })),
    { icon: MapPinIcon, label: "Find us", value: legal.address || SITE.city, href: null, external: false },
  ].filter((c): c is NonNullable<typeof c> => Boolean(c));

  return (
    <Frame sx={{ pt: { xs: 7, md: 11 }, pb: { xs: 10, md: 14 } }}>
      <Eyebrow>Contact</Eyebrow>
      <Typography variant="h1" sx={{ mt: 2, fontSize: { xs: 42, md: 60 }, maxWidth: 720 }}>
        We are happy to help you choose.
      </Typography>
      <Typography sx={{ mt: 2.5, maxWidth: 560, fontSize: 15, color: brand.muted, lineHeight: 1.7 }}>
        Tell us what you wear now, or what you would like to smell like. WhatsApp is the quickest way to reach us.
      </Typography>

      <Box sx={{ mt: { xs: 6, md: 8 }, display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1.2fr" }, gap: { xs: 6, md: 8 } }}>
        <Box sx={{ display: "grid", gap: 1.5, alignContent: "start" }}>
          {cards.map((card) => {
            const Icon = card.icon;
            const inner = (
              <>
                <Icon size={18} strokeWidth={1.5} color={brand.cognac} />
                <Box>
                  <Eyebrow small tone="muted">
                    {card.label}
                  </Eyebrow>
                  <Typography sx={{ mt: 0.5, fontSize: 15 }}>{card.value}</Typography>
                </Box>
              </>
            );
            const sx = { display: "flex", gap: 2, alignItems: "flex-start", border: `1px solid ${brand.stone}`, bgcolor: brand.paper, p: 2.5 } as const;
            return card.href ? (
              <Box
                key={card.label + card.value}
                component="a"
                href={card.href}
                {...(card.external ? { target: "_blank", rel: "noreferrer" } : {})}
                sx={{ ...sx, "&:hover": { borderColor: brand.ink } }}
              >
                {inner}
              </Box>
            ) : (
              <Box key={card.label} sx={sx}>
                {inner}
              </Box>
            );
          })}
        </Box>
        <ContactForm />
      </Box>
    </Frame>
  );
}
