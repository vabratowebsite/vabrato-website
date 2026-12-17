import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SectionTabs, SideNav, TabBar, TopNav, type AppNavItem } from "./nav";

const items: AppNavItem[] = [
  { key: "buyer", label: "Home", href: "/my/buyer", current: true },
  { key: "search", label: "Search", href: "/search" },
  { key: "saved", label: "Saved", href: "/my/saved" },
  { key: "messages", label: "Messages", href: "/my/messages", count: 2, countLabel: "unread" },
  { key: "more", label: "More", href: "/my/more" },
];

describe.each([["TabBar", TabBar], ["TopNav", TopNav], ["SideNav", SideNav]] as const)("%s", (_name, Nav) => {
  it("is a named nav with one link per item and one current link", () => {
    render(<Nav items={items} label="Portal" />);
    const links = within(screen.getByRole("navigation", { name: "Portal" })).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/my/buyer", "/search", "/my/saved", "/my/messages", "/my/more"]);
    expect(links.filter((l) => l.getAttribute("aria-current") === "page").map((l) => l.textContent)).toEqual(["Home"]);
  });
  it("speaks a badge as a number and a word", () => {
    render(<Nav items={items} label="Portal" />);
    expect(screen.getByRole("link", { name: /Messages\s*2 unread/ })).toBeInTheDocument();
  });
  it("shows no badge for 0 or undefined and caps at 99+", () => {
    const { rerender } = render(<Nav items={[{ ...items[3]!, count: 0 }]} label="Portal" />);
    expect(screen.getByRole("link").textContent).toBe("Messages");
    rerender(<Nav items={[{ ...items[3]!, count: 140 }]} label="Portal" />);
    expect(screen.getByRole("link", { name: /Messages\s*99\+ unread/ })).toBeInTheDocument();
  });
  it("renders links through LinkComponent", () => {
    const L = (p: Record<string, unknown>) => <a data-via="link" {...p} />;
    render(<Nav items={items} label="Portal" LinkComponent={L} />);
    for (const l of screen.getAllByRole("link")) expect(l).toHaveAttribute("data-via", "link");
  });
});

describe("TabBar", () => {
  it("gives every link a 44 px target", () => {
    render(<TabBar items={items} label="Portal" />);
    for (const l of screen.getAllByRole("link")) expect(l.className).toMatch(/min-h-\[(4[4-9]|[5-9]\d)px\]/);
  });
  it("marks itself when fixed, so any page that shows it keeps keyboard focus clear of it", () => {
    // The bar also appears outside the frame (search and listing pages for a
    // signed-in member); the scroll padding must follow the bar, not the frame.
    const { rerender } = render(<TabBar items={items} label="Portal" />);
    expect(screen.getByRole("navigation", { name: "Portal" }).className.split(" ")).toContain("app-tab-bar");
    rerender(<TabBar items={items} label="Portal" position="static" />);
    expect(screen.getByRole("navigation", { name: "Portal" }).className.split(" ")).not.toContain("app-tab-bar");
    const css = readFileSync(join(__dirname, "../../tokens/tokens.css"), "utf8");
    expect(css).toMatch(/html:has\(\.app-tab-bar\)\s*\{[^}]*scroll-padding-bottom:\s*88px/);
  });
});

describe("SectionTabs", () => {
  it("renders nothing for fewer than two items", () => {
    const { container } = render(<SectionTabs items={items.slice(0, 1)} label="Saved" />);
    expect(container).toBeEmptyDOMElement();
  });
  it("renders a named nav for two or more", () => {
    render(<SectionTabs items={items.slice(0, 3)} label="Saved" />);
    expect(within(screen.getByRole("navigation", { name: "Saved" })).getAllByRole("link")).toHaveLength(3);
  });
});

describe("focus ring on edge-to-edge menu links", () => {
  it("is drawn inside the link, so a scrolling row, the sidebar or the screen edge cannot clip it", () => {
    // Found in review: the usual ring sits 4 px outside the link. The section
    // row and the sidebar scroll (overflow clips it) and the tab bar touches
    // the bottom of the screen, so parts of the ring disappeared there.
    render(
      <>
        <TabBar items={items} label="Tabs" />
        <TopNav items={items} label="Top" />
        <SideNav items={items} label="Side" />
        <SectionTabs items={items} label="Section" />
      </>,
    );
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(items.length * 4);
    for (const l of links) {
      const cls = l.className.split(" ");
      expect(cls).toContain("focus-visible:outline-2");
      expect(cls).toContain("focus-visible:-outline-offset-2");
      expect(cls).not.toContain("focus-visible:outline-offset-2");
    }
  });
});

describe("TopNav at tablet width", () => {
  it("keeps its links narrow until lg, where the bar has room", () => {
    // Found in review, measured at 768 px: logo, five links, AI Assistant, the
    // bell and the avatar were 12 px wider than the screen. From md to lg the
    // links take less side padding.
    render(<TopNav items={items} label="Portal" />);
    for (const l of screen.getAllByRole("link")) {
      const cls = l.className.split(" ");
      expect(cls).toContain("px-2");
      expect(cls).toContain("lg:px-3");
      expect(cls).not.toContain("px-3");
    }
  });
});
