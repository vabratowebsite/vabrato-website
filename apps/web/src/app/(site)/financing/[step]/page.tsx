import { GuidePage, guideMetadata, guideStaticParams } from "@/components/live/GuidePage";

// Live pages www.vabrato.com/financing/<step>/ (same paths).
type Props = { params: Promise<{ step: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => guideStaticParams("financing");

export async function generateMetadata({ params }: Props) {
  return guideMetadata("financing", (await params).step);
}

export default async function Page({ params }: Props) {
  return <GuidePage guide="financing" step={(await params).step} />;
}
