import { InquiryPage } from "@/components/live/InquiryPage";
import { pageMetadata } from "@/lib/seo";

// Live page www.vabrato.com/help-me-relocate/ (same path).
export const metadata = pageMetadata({
  title: "Help me relocate | Vabrato Real Estate Services",
  description:
    "Want a smooth, stress-free move? Find out how Vabrato Real Estate Services can help you relocate.",
  path: "/help-me-relocate",
});

export default function Page() {
  return (
    <InquiryPage
      title="Help me relocate!"
      crumb="Help Me Relocate!"
      lead="Want a smooth, stress-free move?"
      text="Of course you do! Find out how we can help you today."
      specsTitle="Desired home"
      kind="contact"
      topic="relocate"
    />
  );
}
