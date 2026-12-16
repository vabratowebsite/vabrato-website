import Link from "next/link";
import { MessageIcon, buttonClasses, cx, initials } from "@vabrato/ui/web";
import { agentPhotoUrl } from "@vabrato/lib";
import { ORG } from "@/lib/org";
import type { AgentCard } from "../session";

const tel = (phone: string) => `tel:${phone.replace(/[^0-9+]/g, "")}`;
const box = "flex max-w-md flex-wrap items-start gap-4 border border-line bg-white p-4 font-body text-body-sm text-ink";
const eyebrow = "font-body text-label font-medium uppercase tracking-wide text-gold-ink";
const link = "inline-block py-1 text-navy underline";
const circle = "flex h-14 w-14 flex-none items-center justify-center overflow-hidden rounded-full bg-navy font-body text-body font-bold text-white";

function MessageButton() {
  return (
    <Link href="/my/messages" className={cx(buttonClasses("navy", "sm"), "min-w-0")}>
      <MessageIcon size={18} />
      Message
    </Link>
  );
}

/**
 * The member's agent (or the team) at the foot of every portal page
 * (redesign stage 2): photo, name, title, a Message button, phone and email.
 * The photo is the one uploaded in the console; otherwise initials. The
 * www.vabrato.com headshots are not used here: they do not load on the
 * draft address.
 */
export function AgentContactCard({
  agent,
  supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL,
  showMessage = true,
}: {
  agent: AgentCard | null;
  supabaseUrl?: string;
  /** false on the Messages page, where the button would lead to the page you are on. */
  showMessage?: boolean;
}) {
  if (!agent) {
    const phone = ORG.phones[0];
    return (
      <div className={box}>
        <span aria-hidden="true" className={circle}>
          V
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <p className={eyebrow}>Your team</p>
          <p className="font-medium">{ORG.name}</p>
          {phone && (
            <a href={tel(phone.number)} className={link}>
              {phone.number}
            </a>
          )}
          {showMessage && (
            <div className="pt-2">
              <MessageButton />
            </div>
          )}
        </div>
      </div>
    );
  }
  const photo = agentPhotoUrl(supabaseUrl, agent.photo_path);
  return (
    <div className={box}>
      <span className={circle}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- public image, fixed round box
          <img src={photo} alt={`Photo of ${agent.display_name}`} loading="lazy" decoding="async" className="h-full w-full object-cover object-top" />
        ) : (
          <span aria-hidden="true">{initials(agent.display_name, agent.email ?? "")}</span>
        )}
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className={eyebrow}>Your agent</p>
        <p className="font-medium">
          <a href={`/team/${agent.slug}`} className="inline-block py-1 text-navy underline">
            {agent.display_name}
          </a>
        </p>
        {agent.title && <p className="text-muted">{agent.title}</p>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {agent.phone && (
            <a href={tel(agent.phone)} className={link}>
              {agent.phone}
            </a>
          )}
          {agent.email && (
            <a href={`mailto:${agent.email}`} className={cx(link, "break-all")}>
              {agent.email}
            </a>
          )}
        </div>
        {showMessage && (
          <div className="pt-2">
            <MessageButton />
          </div>
        )}
      </div>
    </div>
  );
}
