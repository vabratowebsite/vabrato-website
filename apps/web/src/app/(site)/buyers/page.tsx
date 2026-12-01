import { GuidePage, guideMetadata } from "@/components/live/GuidePage";

// Live page www.vabrato.com/buyers/ (same path).
export const metadata = guideMetadata("buyers");

export default function Page() {
  return <GuidePage guide="buyers" />;
}
