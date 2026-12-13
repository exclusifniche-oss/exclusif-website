"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import NextLink from "next/link";
import Script from "next/script";
import { usePathname } from "next/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Switch from "@mui/material/Switch";
import Typography from "@mui/material/Typography";
import {
  acceptAll,
  allowed,
  categoriesFor,
  cookieDomains,
  cookiesToClear,
  decision,
  rejectAll,
  shouldAsk,
  withdrawn,
  type Category,
  type Choice,
  type Tracking,
} from "@/features/consent/consent-logic";
import { useConsentStore } from "@/features/consent/consent-store";
import { brand, fonts } from "@/theme/tokens";

/**
 * Cookies a visitor may refuse: Google Analytics 4 ("analytics") and the
 * Meta Pixel ("marketing"), each only when this build has its ID. Nothing of
 * either loads before a yes. With neither ID components/analytics.tsx does
 * not render this at all: no banner, no script.
 */

/** The stored choice only once mounted, so the server's HTML and the first render agree. */
const useMounted = () => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
};

const CATEGORY_TEXT: Record<Category, { title: string; body: string }> = {
  analytics: {
    title: "Analytics",
    body: "Google Analytics: how many people visit and which pages they read, so we can improve the shop.",
  },
  marketing: {
    title: "Marketing",
    body: "Meta Pixel: whether our adverts on Facebook and Instagram bring people to the shop.",
  },
};

const bannerText = (categories: Category[]) =>
  categories.length === 2
    ? "We would like to use cookies to see which pages people visit (Google Analytics) and whether our adverts on Facebook and Instagram work (Meta Pixel)."
    : categories[0] === "analytics"
      ? "We would like to use Google Analytics cookies to see which pages people visit, so we can improve the shop."
      : "We would like to use the Meta Pixel to see whether our adverts on Facebook and Instagram bring people to the shop.";

/** A yes became a no: stop what is loaded, clear what it left, start the page afresh. */
const withdraw = (categories: Category[], tracking: Tracking) => {
  const w = window as unknown as Record<string, unknown> & { fbq?: (...args: unknown[]) => void };
  if (categories.includes("analytics") && tracking.ga4Id) w[`ga-disable-${tracking.ga4Id}`] = true;
  if (categories.includes("marketing")) w.fbq?.("consent", "revoke");
  for (const name of cookiesToClear(document.cookie, categories)) {
    for (const domain of [undefined, ...cookieDomains(window.location.hostname)]) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ""}`;
    }
  }
  window.location.reload();
};

const useDecide = (tracking: Tracking) => {
  const consent = useConsentStore((state) => state.consent);
  const save = useConsentStore((state) => state.save);
  return (choice: Choice) => {
    const gone = withdrawn(consent, choice);
    save(decision(choice, tracking));
    if (gone.length) withdraw(gone, tracking);
  };
};

const Banner = ({ tracking }: { tracking: Tracking }) => {
  const decide = useDecide(tracking);
  const setSettingsOpen = useConsentStore((state) => state.setSettingsOpen);
  return (
    <Box
      component="section"
      aria-label="Cookies"
      sx={{
        position: "fixed",
        zIndex: (theme) => theme.zIndex.snackbar,
        left: { xs: 12, sm: 24 },
        right: { xs: 12, sm: "auto" },
        bottom: { xs: 12, sm: 24 },
        maxWidth: 460,
        p: { xs: 2.5, sm: 3 },
        bgcolor: brand.paper,
        color: brand.ink,
        border: `1px solid ${brand.stone}`,
        boxShadow: "0 12px 40px rgba(20,17,15,0.14)",
      }}
    >
      <Typography sx={{ fontSize: 14, lineHeight: 1.65 }}>
        {bannerText(categoriesFor(tracking))} Nothing else depends on them. See our{" "}
        <Box component={NextLink} href="/privacy#cookies" sx={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}>
          privacy policy
        </Box>
        .
      </Typography>
      <Box sx={{ mt: 2, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
        <Button variant="contained" onClick={() => decide(acceptAll(tracking))} sx={{ flex: "1 1 120px" }}>
          Accept all
        </Button>
        <Button variant="outlined" onClick={() => decide(rejectAll())} sx={{ flex: "1 1 120px" }}>
          Reject all
        </Button>
        <Button variant="text" onClick={() => setSettingsOpen(true)} sx={{ flex: { xs: "1 1 100%", sm: "0 0 auto" } }}>
          Settings
        </Button>
      </Box>
    </Box>
  );
};

const SettingRow = ({ id, title, body, control }: { id: string; title: string; body: string; control: ReactNode }) => (
  <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2, py: 2, borderTop: `1px solid ${brand.stone}` }}>
    <Box sx={{ flex: 1 }}>
      <Typography id={`cookie-${id}-title`} sx={{ fontSize: 14, fontWeight: 500 }}>
        {title}
      </Typography>
      <Typography id={`cookie-${id}-body`} sx={{ mt: 0.5, fontSize: 13, color: brand.muted, lineHeight: 1.6 }}>
        {body}
      </Typography>
    </Box>
    {control}
  </Box>
);

const switchLabels = (id: string) => ({
  input: { "aria-labelledby": `cookie-${id}-title`, "aria-describedby": `cookie-${id}-body` },
});

/** The dialog's body: mounted afresh on each opening, so it starts from what is saved. */
const SettingsForm = ({ tracking }: { tracking: Tracking }) => {
  const consent = useConsentStore((state) => state.consent);
  const decide = useDecide(tracking);
  const [draft, setDraft] = useState<Choice>(() => allowed(consent, tracking));
  return (
    <>
      <DialogTitle id="cookie-settings-title" sx={{ fontFamily: fonts.heading, fontSize: 26, fontWeight: 400 }}>
        Cookie settings
      </DialogTitle>
      <DialogContent sx={{ pb: 1 }}>
        <SettingRow
          id="necessary"
          title="Strictly necessary"
          body="One encrypted cookie keeps your session secure when you send a form or an order; your bag stays on this device. Always on."
          control={<Switch checked disabled slotProps={switchLabels("necessary")} />}
        />
        {categoriesFor(tracking).map((category) => (
          <SettingRow
            key={category}
            id={category}
            title={CATEGORY_TEXT[category].title}
            body={CATEGORY_TEXT[category].body}
            control={
              <Switch
                checked={draft[category]}
                onChange={(event) => setDraft((d) => ({ ...d, [category]: event.target.checked }))}
                slotProps={switchLabels(category)}
              />
            }
          />
        ))}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
        <Button variant="outlined" onClick={() => decide(draft)}>
          Save choices
        </Button>
        <Button variant="contained" onClick={() => decide(acceptAll(tracking))}>
          Accept all
        </Button>
      </DialogActions>
    </>
  );
};

const SettingsDialog = ({ tracking }: { tracking: Tracking }) => {
  const open = useConsentStore((state) => state.settingsOpen);
  const setSettingsOpen = useConsentStore((state) => state.setSettingsOpen);
  return (
    <Dialog open={open} onClose={() => setSettingsOpen(false)} aria-labelledby="cookie-settings-title" fullWidth maxWidth="xs">
      <SettingsForm tracking={tracking} />
    </Dialog>
  );
};

/** Google Analytics 4, once the visitor said yes to analytics. Query strings are never sent. */
const Ga4 = ({ id }: { id: string }) => (
  <>
    <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
    <Script id="ga4-init" strategy="afterInteractive">
      {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${id}', { page_location: window.location.origin + window.location.pathname, send_page_view: false });
gtag('event', 'page_view', { send_to: '${id}', page_location: window.location.origin + window.location.pathname, page_path: window.location.pathname });`}
    </Script>
  </>
);

/** The Meta Pixel, once the visitor said yes to marketing. */
const MetaPixel = ({ id }: { id: string }) => (
  <Script id="meta-pixel" strategy="afterInteractive">
    {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${id}');
fbq('track', 'PageView');`}
  </Script>
);

type Tracker = (...args: unknown[]) => void;

/** A page view for each move inside the shop; each script sends the first itself. */
const PageViews = ({ ga4Id, pixel }: { ga4Id: string | null; pixel: boolean }) => {
  const pathname = usePathname();
  const last = useRef(pathname);
  useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    const w = window as unknown as { gtag?: Tracker; fbq?: Tracker };
    if (ga4Id)
      w.gtag?.("event", "page_view", {
        send_to: ga4Id,
        page_location: window.location.origin + window.location.pathname,
        page_path: window.location.pathname,
        page_title: document.title,
      });
    if (pixel) w.fbq?.("track", "PageView");
  }, [pathname, ga4Id, pixel]);
  return null;
};

/** The banner, the settings and whatever the visitor allowed. */
export const ConsentManager = ({ tracking }: { tracking: Tracking }) => {
  const mounted = useMounted();
  const consent = useConsentStore((state) => state.consent);
  const settingsOpen = useConsentStore((state) => state.settingsOpen);
  if (!mounted) return null;
  const can = allowed(consent, tracking);
  return (
    <>
      {/* Hidden while the settings are open: it sits above dialogs and, on a phone, covered their buttons. */}
      {shouldAsk(consent, tracking) && !settingsOpen ? <Banner tracking={tracking} /> : null}
      <SettingsDialog tracking={tracking} />
      {can.analytics && tracking.ga4Id ? <Ga4 id={tracking.ga4Id} /> : null}
      {can.marketing && tracking.metaPixelId ? <MetaPixel id={tracking.metaPixelId} /> : null}
      {can.analytics || can.marketing ? <PageViews ga4Id={can.analytics ? tracking.ga4Id : null} pixel={can.marketing} /> : null}
    </>
  );
};
