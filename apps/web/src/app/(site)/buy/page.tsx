import { PageBanner } from "@/components/live/PageBanner";
import { Roadmap } from "@/components/live/Roadmap";
import { GUIDES } from "@/lib/live/guides";
import { Button, SectionTitle } from "@vabrato/ui/web";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Buy a home on the Peninsula | Vabrato",
  description: "Search homes, visit open houses and tour with a Vabrato agent in San Mateo and Santa Clara Counties.",
  path: "/buy",
});

export default function BuyPage() {
  return (
    <>
      <PageBanner title="Buying with Vabrato" crumbs={[{ name: "Buy" }]} showTitle={false} />
      <div className="mx-auto max-w-[1140px] space-y-10 px-5 pb-16">
      <SectionTitle as="h1" title="Buying with Vabrato" eyebrow="San Mateo and Santa Clara Counties" />
      <p className="live-copy max-w-prose">
        Purchasing a property is most likely the biggest financial decision you will ever make. Whether this is your first purchase or you are an experienced
        buyer, this decision must be made carefully. Search every home for sale in both counties, see open houses, and request a private tour from any
        listing.
      </p>
      <Roadmap label="Buyers steps" base="/buyers" steps={GUIDES.buyers.steps} />
      <div className="flex flex-wrap gap-4">
        <Button href="/search" variant="navy" underline={false}>
          Search homes
        </Button>
        <Button href="/open-houses">See open houses</Button>
        <Button href="/join">Create a free account</Button>
      </div>
      </div>
    </>
  );
}
