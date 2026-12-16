import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppShell } from "./AppShell";

const primary = [
  { key: "seller", label: "My sale", href: "/my/seller", current: true },
  { key: "more", label: "More", href: "/my/more" },
];
const base = { navLabel: "Portal", primary, title: "14 days to closing", homeHref: "/my/seller" } as const;

describe("AppShell", () => {
  it("renders the title as the only h1 inside main's column, with the eyebrow", () => {
    render(<AppShell {...base} variant="top" eyebrow="Seller portal · 88 Hillcrest Dr (sample)">body</AppShell>);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["14 days to closing"]);
    expect(screen.getByText("Seller portal · 88 Hillcrest Dr (sample)")).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent("body");
  });
  it("takes a page's own header in place of the title block", () => {
    render(
      <AppShell {...base} variant="top" eyebrow="Plain eyebrow" pageActions={<span>Pill</span>} header={<h1>Hero heading</h1>}>
        body
      </AppShell>,
    );
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Hero heading"]);
    expect(screen.queryByText("Plain eyebrow")).toBeNull();
    expect(screen.queryByText("Pill")).toBeNull();
    expect(screen.getByText("Hero heading").closest("[data-page-header]")).not.toBeNull();
  });
  it("keeps the page title short on a phone (redesign stage 5)", () => {
    render(<AppShell {...base} variant="top" eyebrow="E">body</AppShell>);
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1.className).toMatch(/\btext-subhead-lg\b/);
    expect(h1.className).toMatch(/\bmd:text-display-sm\b/);
    expect(h1.closest("[data-page-header] > div")!.className).toMatch(/\bpy-3\b.*\bmd:py-5\b/);
  });
  it("links the logo to the person's home", () => {
    render(<AppShell {...base} variant="top">body</AppShell>);
    expect(screen.getByRole("link", { name: "Vabrato Real Estate Services, home" })).toHaveAttribute("href", "/my/seller");
  });
  it("renders the phone bar and the desktop nav from the same items by default", () => {
    render(<AppShell {...base} variant="top">body</AppShell>);
    const navs = screen.getAllByRole("navigation", { name: "Portal" });
    expect(navs).toHaveLength(2);
    for (const n of navs) expect(within(n).getAllByRole("link").map((l) => l.textContent)).toEqual(["My sale", "More"]);
  });
  it("uses `desktop` for the sidebar and shows the side footer only in the side variant", () => {
    const desktop = [...primary, { key: "members", label: "Members", href: "/members" }];
    const { rerender } = render(<AppShell {...base} variant="side" desktop={desktop} sideFooter={<p>Signed in as Mark</p>}>body</AppShell>);
    expect(screen.getByText("Signed in as Mark")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Members" })).toHaveLength(1);
    rerender(<AppShell {...base} variant="top" sideFooter={<p>Signed in as Mark</p>}>body</AppShell>);
    expect(screen.queryByText("Signed in as Mark")).not.toBeInTheDocument();
  });
  it("renders the section row only when given two or more sections", () => {
    const sections = [{ key: "saved", label: "Homes", href: "/my/saved", current: true }, { key: "searches", label: "Searches", href: "/my/searches" }];
    render(<AppShell {...base} variant="top" sections={sections} sectionsLabel="Saved">body</AppShell>);
    expect(within(screen.getByRole("navigation", { name: "Saved" })).getAllByRole("link")).toHaveLength(2);
  });
  it("leaves room for the fixed bar below md", () => {
    const { container } = render(<AppShell {...base} variant="top">body</AppShell>);
    expect(container.firstElementChild?.className).toMatch(/pb-\[calc\(64px\+env\(safe-area-inset-bottom\)\)\]/);
    expect(container.firstElementChild?.className).toMatch(/md:pb-0/);
  });
  it("puts the page's own status or action beside the title, never in the top bar", () => {
    // The top bar holds the frame's own controls (assistant, bell, avatar). At
    // 320 px there is no room in it for a page's pill or button as well.
    render(
      <AppShell {...base} variant="top" topRight={<a href="/my/account">Account</a>} pageActions={<span>In escrow</span>}>
        body
      </AppShell>,
    );
    const topBar = screen.getByRole("banner");
    expect(within(topBar).getByRole("link", { name: "Account" })).toBeInTheDocument();
    expect(within(topBar).queryByText("In escrow")).not.toBeInTheDocument();
    const pageHeader = screen.getByRole("heading", { level: 1 }).parentElement?.parentElement;
    expect(pageHeader).toContainElement(screen.getByText("In escrow"));
    expect(pageHeader?.className).toMatch(/flex-wrap/);
  });
  it("renders no actions box when the page has none", () => {
    const { container } = render(<AppShell {...base} variant="top">body</AppShell>);
    expect(container.querySelector("[data-page-actions]")).toBeNull();
  });
  it("keeps the sidebar in view while a long page scrolls (side variant, not in the style guide)", () => {
    // The top bar already stays put; a menu that scrolls away under it would leave an empty navy column.
    const { container, rerender } = render(<AppShell {...base} variant="side">body</AppShell>);
    const aside = container.querySelector("aside");
    for (const cls of ["md:sticky", "md:top-0", "md:h-screen", "md:self-start", "md:overflow-y-auto"]) expect(aside?.className.split(" ")).toContain(cls);
    rerender(<AppShell {...base} variant="side" embedded>body</AppShell>);
    expect(container.querySelector(".md\\:sticky")).toBeNull();
  });
  it("closes the gaps in the top bar from md to lg, where five links and the controls are tight", () => {
    render(<AppShell {...base} variant="top">body</AppShell>);
    const row = screen.getByRole("banner").firstElementChild;
    expect(row?.className.split(" ")).toEqual(expect.arrayContaining(["md:gap-4", "lg:gap-6"]));
  });
  it("prints only the page: bars, menus and the section row are left out, and the title block can be dropped", () => {
    // Found in review. Staff print CMAs and sellers print flyers from inside
    // the frame. Their print rules were written for the old frame (title
    // inside <header>); without this the new top bar, the fixed tab bar (on
    // every sheet) and the title block would print too.
    const sections = [{ key: "a", label: "Seller reports", href: "/reports", current: true }, { key: "b", label: "CMAs", href: "/cmas" }];
    const { container } = render(<AppShell {...base} variant="side" sections={sections} sectionsLabel="Reports" sideFooter={<p>Signed in</p>}>body</AppShell>);
    const printHidden = (el: Element | null | undefined) => expect(el?.className.split(" ")).toContain("print:hidden");
    printHidden(container.querySelector("aside"));
    printHidden(screen.getByRole("banner"));
    printHidden(screen.getByRole("navigation", { name: "Reports" }).parentElement?.parentElement);
    for (const bar of screen.getAllByRole("navigation", { name: "Portal" })) if (bar.className.includes("fixed")) printHidden(bar);
    expect(container.firstElementChild?.className.split(" ")).toContain("print:pb-0");
    const titleBlock = screen.getByRole("heading", { level: 1 }).closest("[data-page-header]");
    expect(titleBlock).not.toBeNull();
    expect(titleBlock?.className).not.toMatch(/print:hidden/);
  });
  it("embedded: no main landmark and the title is an h2", () => {
    render(<AppShell {...base} variant="top" embedded>body</AppShell>);
    expect(screen.queryByRole("main")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "14 days to closing" })).toBeInTheDocument();
  });
});
