import Link from "next/link";
import { DeliveryAreasTable } from "@/features/legal/delivery-areas-table";
import { LegalDocument, LegalParagraph, type LegalSection } from "@/features/legal/legal-document";
import { buildMetadata } from "@/lib/metadata";
import { contentService } from "@/services/content/content.service";

export const generateMetadata = () =>
  buildMetadata({ title: "Delivery & returns", description: "How we deliver, and what to do if something is wrong.", path: "/policies" });

const paragraphs = (text: string) =>
  text
    .split(/\n\s*\n|\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => <LegalParagraph key={p.slice(0, 40)}>{p}</LegalParagraph>);

/** The shop's own policy text, as written in HawiliERP → Settings → Policies. */
export default async function PoliciesPage() {
  const { policies } = await contentService.getSettingsBundle();
  const missing = <LegalParagraph>Please <Link href="/contact">ask us</Link> — we will explain before you order.</LegalParagraph>;

  const sections: LegalSection[] = [
    {
      id: "delivery",
      title: "Delivery",
      body: (
        <>
          {policies.deliveryPolicy ? paragraphs(policies.deliveryPolicy) : missing}
          <DeliveryAreasTable />
          <LegalParagraph>We confirm the delivery time and cost with you when we call about your order.</LegalParagraph>
        </>
      ),
    },
    { id: "returns", title: "Returns", body: policies.returnPolicy ? paragraphs(policies.returnPolicy) : missing },
  ];

  return (
    <LegalDocument
      overline="Help"
      title="Delivery & returns"
      intro="How your order reaches you, and what to do if something is not right."
      sections={sections}
      closing={
        <>
          Questions? See the <Link href="/faq">FAQ</Link> or <Link href="/contact">contact us</Link>.
        </>
      }
    />
  );
}
