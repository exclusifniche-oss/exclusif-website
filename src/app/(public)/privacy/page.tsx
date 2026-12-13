import Link from "next/link";
import { LegalDocument, LegalList, LegalParagraph, type LegalSection } from "@/features/legal/legal-document";
import { TERMS_LAST_UPDATED, operatorOf, retentionOf } from "@/features/legal/legal-identity";
import { tracking } from "@/lib/env";
import { buildMetadata } from "@/lib/metadata";
import { resolveSiteName } from "@/lib/site-name";
import { contentService } from "@/services/content/content.service";

export const generateMetadata = () =>
  buildMetadata({
    title: "Privacy policy",
    description: "What we collect when you use this shop, why, who sees it and how long we keep it.",
    path: "/privacy",
  });

export default async function PrivacyPage() {
  const settings = await contentService.getSettingsBundle();
  const siteName = resolveSiteName(settings);
  const operator = operatorOf(siteName, settings.legal);
  const email = settings.contact.emails[0]?.value;
  const address = settings.legal.address;
  const usesAnalytics = Boolean(tracking.ga4Id);
  const usesPixel = Boolean(tracking.metaPixelId);

  const sections: LegalSection[] = [
    {
      id: "who",
      title: "Who is responsible",
      body: (
        <LegalParagraph>
          {siteName} is operated by {operator}, which decides how the information below is used.
        </LegalParagraph>
      ),
    },
    {
      id: "what",
      title: "What we collect",
      body: (
        <>
          <LegalParagraph>We only ask for what an order actually needs.</LegalParagraph>
          <LegalList
            items={[
              <>
                <strong>When you place an order:</strong> your name, phone and WhatsApp number, your email if you
                give one, the delivery area and address, any gift message, and the bottles you chose. We use these to
                confirm, deliver and account for your order.
              </>,
              <>
                <strong>When you write to us:</strong> what you put in the contact form, so we can reply.
              </>,
              <>
                <strong>When you join the newsletter:</strong> your email address. Every email carries your own
                unsubscribe link.
              </>,
              <>
                <strong>In your browser:</strong> your bag, wishlist and chosen currency
                {usesAnalytics || usesPixel ? ", and your cookie choice," : null} are kept on your own device (local
                storage) and never sent to us until you place an order.
              </>,
            ]}
          />
        </>
      ),
    },
    {
      id: "cookies",
      title: "Cookies",
      body: (
        <>
          <LegalParagraph>
            One cookie is essential: it keeps your session secure when you send us a form or an order. It is
            encrypted and cannot be read by scripts on the page.
          </LegalParagraph>
          {usesAnalytics ? (
            <LegalParagraph>
              <strong>Analytics:</strong> Google Analytics (<code>_ga</code> cookies) measures how many people visit
              and which pages they read. It loads only if you allow analytics cookies in the cookie banner; if you
              reject them, it is never loaded.
            </LegalParagraph>
          ) : null}
          {usesPixel ? (
            <LegalParagraph>
              <strong>Marketing:</strong> the Meta Pixel (<code>_fbp</code> cookie) tells us whether our adverts on
              Facebook and Instagram bring people to the shop. It loads only if you allow marketing cookies; if you
              reject them, it is never loaded.
            </LegalParagraph>
          ) : null}
          {usesAnalytics || usesPixel ? (
            <LegalParagraph>
              You can change your answer at any time with &ldquo;Cookie settings&rdquo; at the foot of every page.
              Withdrawing it deletes those cookies from this site.
            </LegalParagraph>
          ) : null}
        </>
      ),
    },
    {
      id: "who-sees",
      title: "Who else sees it",
      body: (
        <>
          <LegalParagraph>We never sell your information. It is shared only with the services that run the shop:</LegalParagraph>
          <LegalList
            items={[
              <>
                <strong>HawiliERP</strong> — the business system where your order is recorded, stocked and invoiced.
              </>,
              <>
                <strong>Our email provider</strong> — sends newsletter emails and replies.
              </>,
              <>
                <strong>Delivery riders or couriers</strong> — your name, phone and address, only to deliver your
                order.
              </>,
              ...(usesAnalytics
                ? [
                    <>
                      <strong>Google Analytics</strong> — only if you accept analytics cookies.
                    </>,
                  ]
                : []),
              ...(usesPixel
                ? [
                    <>
                      <strong>Meta (Facebook and Instagram)</strong> — only if you accept marketing cookies.
                    </>,
                  ]
                : []),
            ]}
          />
        </>
      ),
    },
    {
      id: "retention",
      title: "How long we keep it",
      body: (
        <LegalParagraph>
          Order records are kept for {retentionOf(settings.legal)}. Messages are kept while we are helping you and
          for a reasonable time after. Newsletter addresses are removed when you unsubscribe.
        </LegalParagraph>
      ),
    },
    {
      id: "rights",
      title: "Your rights",
      body: (
        <LegalParagraph>
          You can ask to see the information we hold about you, to correct it, or to have it deleted where the law
          does not require us to keep it. Contact us using the details below and we will answer within 30 days.
        </LegalParagraph>
      ),
    },
    {
      id: "contact",
      title: "Contact",
      body: (
        <>
          <LegalParagraph>
            {email ? <>Email {email}, or use the </> : <>Use the </>}
            <Link href="/contact">contact page</Link>.
          </LegalParagraph>
          {address ? <LegalParagraph>Address: {address}</LegalParagraph> : null}
        </>
      ),
    },
  ];

  return (
    <LegalDocument
      overline="Privacy"
      title="Privacy policy"
      intro={`What ${siteName} collects when you use this site, why, who sees it and how long we keep it.`}
      lastUpdated={TERMS_LAST_UPDATED}
      sections={sections}
    />
  );
}
