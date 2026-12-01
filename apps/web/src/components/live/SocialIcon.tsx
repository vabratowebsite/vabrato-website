import type { SocialNetwork } from "@/lib/live/site";
import { FacebookGlyph, InstagramGlyph, LinkedInGlyph, YelpGlyph, YouTubeGlyph } from "./icons";

const ICONS = {
  facebook: FacebookGlyph,
  instagram: InstagramGlyph,
  youtube: YouTubeGlyph,
  yelp: YelpGlyph,
  linkedin: LinkedInGlyph,
} as const;

export function SocialIcon({
  network,
  size = 18,
  className,
}: {
  network: SocialNetwork;
  size?: number;
  className?: string;
}) {
  const Icon = ICONS[network];
  return <Icon size={size} className={className} />;
}
