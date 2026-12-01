import { InquiryPage } from "@/components/live/InquiryPage";
import { pageMetadata } from "@/lib/seo";

// Live page www.vabrato.com/what-is-my-home-worth/ (same path; same form as Home Valuation).
export const metadata = pageMetadata({
  title: "What is my home worth? | Vabrato Real Estate Services",
  description:
    "Selling your home? Get a comparative market analysis from Vabrato Real Estate Services.",
  path: "/what-is-my-home-worth",
});

export default function Page() {
  return (
    <InquiryPage
      title="What is my home worth?"
      crumb="What is My Home Worth?"
      lead="Selling your home?"
      text="We’re here to help you price it right – get a comparative market analysis today."
      specsTitle="Home specifications"
      kind="valuation"
    />
  );
}
