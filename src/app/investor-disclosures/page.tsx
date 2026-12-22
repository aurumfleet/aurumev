import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/LegalDocumentView";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Investor Disclosures",
  description:
    "Governance disclosures, financial reporting distinctions, and commercial partnership terms for Aurum Fleet Solutions Pvt Ltd.",
  path: "/investor-disclosures",
});

export default function InvestorDisclosuresPage() {
  return (
    <LegalDocumentView
      eyebrow="Governance & Disclosures"
      title="Investor Disclosures & Agreement Terms"
      sections={[
        {
          heading: "1. Committed Scheduled Rental Payouts",
          body: "All scheduled monthly rental payouts published across Aurum Fleet Solutions Pvt Ltd's defined EV fleet plans (2 to 50 EVs) are committed under the executed 48-month commercial fleet deployment agreement, backed by active vehicle deployment and managed hub operations.",
        },
        {
          heading: "2. Transparent Financial Reporting",
          body: "Partner reporting shared by Aurum Fleet Solutions Pvt Ltd clearly tracks scheduled monthly rental disbursements, fleet unit allocation, preventive maintenance coverage, and 48-month exit selection.",
        },
        {
          heading: "3. Formal Agreements & Onboarding",
          body: "All fleet partnership onboarding includes formal legal agreement execution, KYC verification, GST-compliant invoicing, and asset-level allocation documentation.",
        },
      ]}
    />
  );
}
