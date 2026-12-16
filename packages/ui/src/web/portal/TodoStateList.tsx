import { cx } from "../cx";
import { CheckIcon } from "../icons";

export interface TodoState {
  title: string;
  /** Preformatted date, e.g. "Mon, Dec 21". */
  due: string;
  done: boolean;
}

/**
 * Read-only to-do rows (seller home): staff mark a sale's to-dos done, so the
 * seller sees each one's state, not a checkbox. The state is in words for
 * screen readers and in the circle's fill on screen.
 */
export function TodoStateList({ items, label }: { items: TodoState[]; label: string }) {
  return (
    <ul aria-label={label} className="list-none">
      {items.map((t, i) => (
        <li key={`${t.title}-${t.due}-${i}`} className="flex min-h-[44px] items-center gap-3 border-b border-line py-2 last:border-b-0">
          <span
            aria-hidden="true"
            className={cx("flex h-4 w-4 flex-none items-center justify-center rounded-full border-2", t.done ? "border-navy bg-navy text-white" : "border-muted bg-white")}
          >
            {t.done && <CheckIcon size={10} strokeWidth={3} />}
          </span>
          <span className={cx("min-w-0 flex-1 font-body text-body-sm", t.done ? "text-muted line-through" : "text-ink")}>
            <span className="sr-only">{t.done ? "Done: " : "To do: "}</span>
            {t.title}
          </span>
          <span className="flex-none font-body text-caption text-muted">{t.due}</span>
        </li>
      ))}
    </ul>
  );
}
