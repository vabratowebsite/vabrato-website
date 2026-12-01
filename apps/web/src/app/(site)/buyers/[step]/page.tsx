import { GuidePage, guideMetadata, guideStaticParams } from "@/components/live/GuidePage";

// Live pages www.vabrato.com/buyers/<step>/ (same paths).
type Props = { params: Promise<{ step: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => guideStaticParams("buyers");

export async function generateMetadata({ params }: Props) {
  return guideMetadata("buyers", (await params).step);
}

export default async function Page({ params }: Props) {
  return <GuidePage guide="buyers" step={(await params).step} />;
}
