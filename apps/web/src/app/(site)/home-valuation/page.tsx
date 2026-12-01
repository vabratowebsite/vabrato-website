import { InquiryPage } from "@/components/live/InquiryPage";
import { pageMetadata } from "@/lib/seo";

// Live page www.vabrato.com/home-valuation/ (same path).
export const metadata = pageMetadata({
  title: "Home valuation | Vabrato Real Estate Services",
  description:
    "Selling your home? Get a comparative market analysis from Vabrato Real Estate Services.",
  path: "/home-valuation",
});

export default function Page() {
  return (
    <InquiryPage
      title="Home valuation"
      crumb="Home Valuation"
      lead="Selling your home?"
      text="We’re here to help you price it right – get a comparative market analysis today."
      specsTitle="Home specifications"
      kind="valuation"
    />
  );
}
