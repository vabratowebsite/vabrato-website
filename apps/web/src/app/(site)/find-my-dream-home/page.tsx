import { InquiryPage } from "@/components/live/InquiryPage";
import { pageMetadata } from "@/lib/seo";

// Live page www.vabrato.com/find-my-dream-home/ (same path).
export const metadata = pageMetadata({
  title: "Find my dream home | Vabrato Real Estate Services",
  description:
    "Tell Vabrato what you’re looking for and get the latest listings delivered straight to your inbox.",
  path: "/find-my-dream-home",
});

export default function Page() {
  return (
    <InquiryPage
      title="Find my dream home!"
      crumb="Find My Dream Home!"
      lead="Are you ready to find your dream home?"
      text="Tell us what you’re looking for! Get the latest listings delivered straight to your inbox."
      specsTitle="Desired home"
      kind="contact"
      topic="buying"
    />
  );
}
