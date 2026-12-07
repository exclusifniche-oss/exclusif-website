import Script from "next/script";
import { env } from "@/lib/env";
import { AnalyticsPageViews } from "@/components/analytics-page-views";
import { CookieBanner, CookieConsentGate } from "@/components/cookie-consent";

/** Google Analytics, where a shop measures its audience — only after the visitor accepts. */

export const Analytics = () => {
  if (!env.NEXT_PUBLIC_GA_ID) {
    return null;
  }

  return (
    <>
      <CookieBanner measurementId={env.NEXT_PUBLIC_GA_ID} />
      <CookieConsentGate>
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${env.NEXT_PUBLIC_GA_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${env.NEXT_PUBLIC_GA_ID}', {
            page_location: window.location.origin + window.location.pathname,
            send_page_view: false,
          });
          gtag('event', 'page_view', {
            send_to: '${env.NEXT_PUBLIC_GA_ID}',
            page_location: window.location.origin + window.location.pathname,
            page_path: window.location.pathname,
          });
        `}
        </Script>
        <AnalyticsPageViews measurementId={env.NEXT_PUBLIC_GA_ID} />
      </CookieConsentGate>
    </>
  );
};
