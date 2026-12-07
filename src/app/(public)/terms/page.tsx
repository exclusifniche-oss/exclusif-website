import Link from "next/link";
import { LegalDocument, LegalList, LegalParagraph, type LegalSection } from "@/features/legal/legal-document";
import { TERMS_LAST_UPDATED, governingLawOf, operatorOf } from "@/features/legal/legal-identity";
import { buildMetadata } from "@/lib/metadata";
import { resolveSiteName } from "@/lib/site-name";
import { contentService } from "@/services/content/content.service";

export const generateMetadata = () =>
  buildMetadata({
    title: "Terms of Service",
    description: "The terms you agree to when you use this shop or place an order.",
    path: "/terms",
  });

export default async function TermsPage() {
  const settings = await contentService.getSettingsBundle();
  const siteName = resolveSiteName(settings);
  const primaryEmail = settings.contact.emails[0]?.value;
  const operator = operatorOf(siteName, settings.legal);

  const sections: LegalSection[] = [
    {
      id: "who-we-are",
      title: "Who you are dealing with",
      body: (
        <LegalParagraph>
          {siteName} is operated by {operator}. &ldquo;We&rdquo; and &ldquo;us&rdquo; mean that business;
          &ldquo;you&rdquo; means anyone using this site.
        </LegalParagraph>
      ),
    },
    {
      id: "acceptance",
      title: "Agreeing to these terms",
      body: (
        <LegalParagraph>
          Using the site or placing an order means you accept these terms and the{" "}
          <Link href="/privacy">privacy policy</Link>. When you place an order we record that you accepted them, when,
          and which version. If you do not accept them, please do not use the site.
        </LegalParagraph>
      ),
    },
    {
      id: "orders",
      title: "Orders, prices and payment",
      body: (
        <>
          <LegalParagraph>
            Placing an order is an offer to buy. It becomes a contract when we confirm it with you by phone or
            WhatsApp. We may decline an order — for example if a bottle has sold out, if a price was shown wrongly,
            or if we cannot reach you to confirm delivery.
          </LegalParagraph>
          <LegalParagraph>
            Prices are set in Tanzanian shillings. If you choose to see another currency it is converted for
            display only; the amount you pay is the shilling amount on your order. Where VAT applies it is included
            in the price.
          </LegalParagraph>
          <LegalParagraph>
            <strong>Payment is not taken on this site.</strong> We agree payment with you when we confirm the order,
            so no card or mobile-money details are entered here or stored by us.
          </LegalParagraph>
          <LegalParagraph>
            A discount code applies only if it is valid at the moment the order is placed, and only once unless we
            say otherwise.
          </LegalParagraph>
        </>
      ),
    },
    {
      id: "delivery",
      title: "Delivery, returns and cancellation",
      body: (
        <LegalParagraph>
          Delivery, returns and cancellation are set out in our <Link href="/policies">shop policies</Link>, which
          form part of these terms. The delivery fee shown at checkout is confirmed with you before dispatch.
        </LegalParagraph>
      ),
    },
    {
      id: "products",
      title: "About the fragrances",
      body: (
        <LegalParagraph>
          Every bottle we sell is genuine and sealed, as described on our{" "}
          <Link href="/authenticity">authenticity</Link> page. Notes, longevity and sillage are guidance: a fragrance
          wears differently on different skin and in different weather, and that difference is not a fault. Houses
          sometimes change a bottle&apos;s packaging between batches. If what arrives is not what you ordered, tell
          us and we will put it right under our <Link href="/policies#returns">return policy</Link>.
        </LegalParagraph>
      ),
    },
    {
      id: "acceptable-use",
      title: "What you may not do",
      body: (
        <LegalList
          items={[
            "Interfere with the site, or try to reach data or systems that are not yours.",
            "Scrape the site at a volume that affects other people, or work around rate limits.",
            "Copy our photographs, text or branding for your own commercial use without written permission.",
            "Use the site to do anything unlawful.",
          ]}
        />
      ),
    },
    {
      id: "liability",
      title: "Our responsibility to you",
      body: (
        <LegalParagraph>
          We are responsible for loss that we cause by failing to meet these terms, but not for loss that was not
          foreseeable, nor for business losses such as lost profit. Nothing here limits any right you have under
          consumer-protection law that cannot be limited, including your rights if goods are faulty or not as
          described.
        </LegalParagraph>
      ),
    },
    {
      id: "changes",
      title: "Changes to these terms",
      body: (
        <LegalParagraph>
          We may update these terms. The date at the top shows when they last changed, and the version published
          here when you place an order is the one that applies to it.
        </LegalParagraph>
      ),
    },
    {
      id: "law",
      title: "Law and disputes",
      body: (
        <LegalParagraph>
          These terms are governed by {governingLawOf(settings.legal)}. Please talk to us first — almost everything
          is quicker to settle that way.
        </LegalParagraph>
      ),
    },
    {
      id: "contact",
      title: "Contact us",
      body: (
        <LegalParagraph>
          {primaryEmail ? <>Email {primaryEmail}, or use the </> : <>Use the </>}
          <Link href="/contact">contact page</Link>. Our phone and WhatsApp numbers are there too.
        </LegalParagraph>
      ),
    },
  ];

  return (
    <LegalDocument
      overline="The rules"
      title="Terms of Service"
      intro={`The terms you agree to when you use ${siteName} or place an order.`}
      lastUpdated={TERMS_LAST_UPDATED}
      sections={sections}
      closing={
        <>
          See also our <Link href="/privacy">privacy policy</Link> and <Link href="/policies">shop policies</Link>.
        </>
      }
    />
  );
}
