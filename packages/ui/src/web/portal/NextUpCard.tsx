import { CalendarIcon } from "../icons";

/** The sale's next milestone and its date (seller home, redesign stage 2). Not a link: there is nothing to open. */
export function NextUpCard({ title, date }: { title: string; date: string }) {
  return (
    <section aria-label="Next up" className="flex items-center gap-4 border border-l-4 border-line border-l-gold bg-white p-4 md:p-5">
      <span aria-hidden="true" className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-gold-50 text-gold-ink">
        <CalendarIcon size={20} />
      </span>
      <div className="min-w-0">
        <p className="font-body text-label font-bold uppercase tracking-wide text-gold-ink">{`Next up · ${date}`}</p>
        <p className="font-subhead text-subhead-sm text-navy">{title}</p>
      </div>
    </section>
  );
}
