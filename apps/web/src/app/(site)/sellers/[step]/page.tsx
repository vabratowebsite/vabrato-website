import { GuidePage, guideMetadata, guideStaticParams } from "@/components/live/GuidePage";

// Live pages www.vabrato.com/sellers/<step>/ (same paths).
type Props = { params: Promise<{ step: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => guideStaticParams("sellers");

export async function generateMetadata({ params }: Props) {
  return guideMetadata("sellers", (await params).step);
}

export default async function Page({ params }: Props) {
  return <GuidePage guide="sellers" step={(await params).step} />;
}
