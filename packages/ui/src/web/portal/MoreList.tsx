import { useId } from "react";
import { cx, focusLight } from "../cx";
import { ChevronRightIcon } from "../icons";
import type { AppNavGroup, AppNavItem, LinkLike } from "./nav";

/**
 * The "More" page: every destination that is not on the bar, in groups, each
 * row a link with an icon and a one-line description. Empty groups are skipped.
 */
export function MoreList({ groups, LinkComponent = "a" }: { groups: AppNavGroup[]; LinkComponent?: LinkLike }) {
  return (
    <div className="space-y-6">
      {groups
        .filter((g) => g.items.length > 0)
        .map((g, i) => (
          <Group key={g.label ?? `group-${i}`} group={g} L={LinkComponent} />
        ))}
    </div>
  );
}

function Group({ group, L }: { group: AppNavGroup; L: LinkLike }) {
  const id = useId();
  const list = (
    <ul className="divide-y divide-line border border-line bg-white">
      {group.items.map((it) => (
        <li key={it.key}>
          <Row item={it} L={L} />
        </li>
      ))}
    </ul>
  );
  if (!group.label) return list;
  return (
    <section role="group" aria-labelledby={id} className="space-y-2">
      <h2 id={id} className="font-body text-label font-bold uppercase tracking-label text-gold-ink">
        {group.label}
      </h2>
      {list}
    </section>
  );
}

function Row({ item, L }: { item: AppNavItem; L: LinkLike }) {
  return (
    <L
      href={item.href}
      aria-current={item.current ? "page" : undefined}
      className={cx("flex min-h-[56px] items-center gap-3 px-4 py-2 font-body text-ink hover:bg-soft", focusLight)}
    >
      {item.icon && (
        <span aria-hidden="true" className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-navy-50 text-navy">
          {item.icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-body-sm font-medium">{item.label}</span>
        {item.description && <span className="block text-caption text-muted">{item.description}</span>}
      </span>
      <ChevronRightIcon size={18} className="flex-none text-navy" />
    </L>
  );
}
