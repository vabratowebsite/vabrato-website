import type { ReactNode } from "react";
import { cx, focusLight } from "../cx";
import { Logo } from "../site/Logo";
import { SectionTabs, SideNav, TabBar, TopNav, type AppNavItem, type LinkLike } from "./nav";

export interface AppShellProps {
  /** md+ layout: "top" for members, "side" for the console. */
  variant: "top" | "side";
  /** Accessible name of the main navigation: "Portal", "Console". */
  navLabel: string;
  /** The bottom tab bar below md (up to five). */
  primary: AppNavItem[];
  /** md+ items; defaults to `primary`. The console passes its eight rows. */
  desktop?: AppNavItem[];
  /** Pages of the current section, shown as a row under the page header. */
  sections?: AppNavItem[];
  sectionsLabel?: string;
  /** "Seller portal · 88 Hillcrest Dr, San Carlos (sample)" */
  eyebrow?: string;
  title: string;
  /**
   * Right side of the top bar: the frame's own controls (assistant,
   * notifications, avatar). Nothing else: at 320 px the bar has no spare room.
   */
  topRight?: ReactNode;
  /** The page's own status pill or action. Sits beside the title and wraps under it on a narrow screen. */
  pageActions?: ReactNode;
  /**
   * A page's own header (the seller home's hero), in place of the eyebrow,
   * title and pageActions block. Full width; it must carry the page's heading.
   */
  header?: ReactNode;
  /** Signed-in box at the foot of the sidebar; variant "side" only. */
  sideFooter?: ReactNode;
  /** Where the logo links to: the person's home screen. */
  homeHref: string;
  logoSrc?: string;
  LinkComponent?: LinkLike;
  /** Style guide: no <main>, title as <h2>, nothing fixed to the viewport. */
  embedded?: boolean;
  children: ReactNode;
}

/**
 * Frame for the member portal and the console (redesign stage 1).
 * In print only the page is left: the bars, the menus and the section row
 * are hidden. The title block (data-page-header) prints unless a page's own
 * print rules drop it (a flyer does; a CMA keeps it).
 * Below md: a white top bar, the page, and a fixed bottom tab bar.
 * From md up: the same items in the top bar ("top") or a navy sidebar ("side").
 * The wrapper leaves room for the fixed bar so it never covers content or focus.
 */
export function AppShell({
  variant,
  navLabel,
  primary,
  desktop = primary,
  sections,
  sectionsLabel = "Section",
  eyebrow,
  title,
  topRight,
  pageActions,
  header,
  sideFooter,
  homeHref,
  logoSrc,
  LinkComponent: L = "a",
  embedded,
  children,
}: AppShellProps) {
  const Main = embedded ? "div" : "main";
  const H = embedded ? "h2" : "h1";
  const Side = embedded ? "div" : "aside";
  const side = variant === "side";
  const column = side ? undefined : "mx-auto w-full max-w-site";

  const logo = (className?: string) => (
    <L href={homeHref} aria-label="Vabrato Real Estate Services, home" className={cx("flex min-h-[44px] flex-none items-center", focusLight, className)}>
      <Logo src={logoSrc} size="sm" />
    </L>
  );

  return (
    <div className={cx("bg-soft", !embedded && "app-shell min-h-screen pb-[calc(64px+env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] md:pb-0 print:pb-0", side && "md:flex")}>
      {side && (
        <Side className={cx("hidden bg-navy text-white md:flex md:w-60 md:flex-none md:flex-col print:hidden", !embedded && "md:sticky md:top-0 md:h-screen md:self-start md:overflow-y-auto")}>
          <div className="m-4 flex justify-center bg-white px-4 py-2">{logo()}</div>
          <div className="flex-1">
            <SideNav items={desktop} label={navLabel} LinkComponent={L} />
          </div>
          {sideFooter && <div className="m-4 bg-white/10 p-4 font-body text-body-sm text-white">{sideFooter}</div>}
        </Side>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className={cx("z-30 border-b border-line bg-white print:hidden", !embedded && "sticky top-0")}>
          <div className={cx("flex min-h-[56px] items-center gap-2 px-4 md:gap-4 md:px-9 lg:gap-6", column)}>
            {logo(side ? "md:hidden" : undefined)}
            {!side && <TopNav items={desktop} label={navLabel} LinkComponent={L} />}
            <div className="ml-auto flex items-center gap-1 md:gap-3">{topRight}</div>
          </div>
        </header>
        {header ? (
          <div data-page-header="">{header}</div>
        ) : (
          <div data-page-header="" className="border-b border-line bg-white">
            <div className={cx("flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-4 py-3 md:px-9 md:py-5", column)}>
              <div className="min-w-0">
                {eyebrow && <p className="font-body text-label font-medium uppercase tracking-wide text-gold-ink">{eyebrow}</p>}
                {/* Shorter on a phone (redesign stage 5). */}
                <H className="font-display text-subhead-lg uppercase text-navy md:text-display-sm">{title}</H>
              </div>
              {pageActions && (
                <div data-page-actions="" className="flex max-w-full flex-wrap items-center gap-3">
                  {pageActions}
                </div>
              )}
            </div>
          </div>
        )}
        {sections && sections.length > 1 && (
          <div className="border-b border-line bg-white print:hidden">
            <div className={column}>
              <SectionTabs items={sections} label={sectionsLabel} LinkComponent={L} />
            </div>
          </div>
        )}
        <Main className="flex-1">
          <div className={cx("px-4 py-6 md:px-9", column)}>{children}</div>
        </Main>
      </div>
      <TabBar items={primary} label={navLabel} LinkComponent={L} position={embedded ? "static" : "fixed"} />
    </div>
  );
}
