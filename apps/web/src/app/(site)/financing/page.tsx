import { GuidePage, guideMetadata } from "@/components/live/GuidePage";

// Live page www.vabrato.com/financing/ (same path).
export const metadata = guideMetadata("financing");

export default function Page() {
  return <GuidePage guide="financing" />;
}
