import { ListingPhotoPlaceholder } from "@vabrato/ui/web";
import { agentPhotoUrl } from "@vabrato/lib";
import { LIVE_AGENT_PHOTOS } from "@/lib/live/team";

// Agent headshot from the public agent-photos bucket (uploaded in the
// console, S6 PR 4); until there is one, the headshot from www.vabrato.com;
// otherwise the placeholder.
export function AgentPhoto({
  name,
  path,
  slug,
  eager,
}: {
  name: string;
  path: string | null;
  slug?: string;
  eager?: boolean;
}) {
  const src =
    agentPhotoUrl(process.env.NEXT_PUBLIC_SUPABASE_URL, path) ??
    (slug ? LIVE_AGENT_PHOTOS[slug] : undefined);
  if (!src) return <ListingPhotoPlaceholder tint="steel" label={`${name} photo (placeholder)`} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- public image, fixed aspect box
    <img
      src={src}
      alt={`Photo of ${name}`}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className="h-full w-full object-cover object-top"
    />
  );
}
