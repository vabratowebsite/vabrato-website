import { GuidePage, guideMetadata } from "@/components/live/GuidePage";

// Live page www.vabrato.com/sellers/ (same path).
export const metadata = guideMetadata("sellers");

export default function Page() {
  return <GuidePage guide="sellers" />;
}
