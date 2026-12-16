import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PortalBand } from "./PortalBand";
import { PursuitCard } from "./PursuitCard";
import { StatLinks } from "./StatLinks";
import { StatusLadder } from "./StatusLadder";

const view = {
  id: "p1",
  href: "/my/pursuing/p1",
  title: "412 Alder Ln (sample)",
  photo: { src: "https://photos.example.com/1.jpg", alt: "" as const },
  badges: [{ label: "Price reduced", tone: "red" as const }],
  priceLine: "$2,395,000 · 3 bd · 2 ba",
  step: "Offer made" as const,
  statusLabel: "Offer made",
  courtesy: null,
};

describe("PortalBand", () => {
  it("is the page heading with its eyebrow and whatever sits under it", () => {
    render(
      <PortalBand eyebrow="Buyer portal" title="Good evening, Jordan">
        <p>numbers</p>
      </PortalBand>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Good evening, Jordan");
    expect(screen.getByText("Buyer portal")).toBeInTheDocument();
    expect(screen.getByText("numbers")).toBeInTheDocument();
  });
  it("keeps its text in the site column, or lines it up with a full-width page (the console)", () => {
    const { container, rerender } = render(<PortalBand eyebrow="E" title="T" />);
    expect(container.querySelector(".max-w-site")).not.toBeNull();
    rerender(<PortalBand eyebrow="E" title="T" contained={false} />);
    expect(container.querySelector(".max-w-site")).toBeNull();
  });
});

describe("StatLinks", () => {
  it("makes each number a link named by its number and label", () => {
    render(
      <StatLinks
        tone="dark"
        items={[
          { key: "saved", value: "6", label: "Saved homes", href: "/my/saved" },
          { key: "new", value: "3", label: "New updates", href: "/my/alerts", highlight: true },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: "6 Saved homes" })).toHaveAttribute("href", "/my/saved");
    expect(screen.getByRole("link", { name: "3 New updates" }).className).toMatch(/min-h-\[44px\]/);
  });
});

describe("StatusLadder bar", () => {
  it("keeps the list semantics and shows the current step's name", () => {
    render(<StatusLadder variant="bar" current="Offer made" label="Progress for 412 Alder Ln" />);
    const steps = within(screen.getByRole("list", { name: "Progress for 412 Alder Ln" })).getAllByRole("listitem");
    expect(steps.map((s) => s.textContent)).toEqual(["Watching (done)", "Toured (done)", "Offer made", "In escrow", "Purchased"]);
    expect(steps[2]).toHaveAttribute("aria-current", "step");
    expect(screen.getAllByText("Offer made")).toHaveLength(2); // the sr-only step and the visible name
  });
});

describe("PursuitCard", () => {
  it("links by the address alone, with a decorative photo and the step bar", () => {
    render(<PursuitCard {...view} />);
    expect(screen.getByRole("link")).toHaveAccessibleName("412 Alder Ln (sample)");
    expect(screen.getByRole("link")).toHaveAttribute("href", "/my/pursuing/p1");
    expect(screen.queryByRole("img")).toBeNull(); // alt="" keeps it out of the tree
    expect(screen.getByText("Price reduced")).toBeInTheDocument();
    expect(screen.getByText("$2,395,000 · 3 bd · 2 ba")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Progress for 412 Alder Ln (sample)" })).toBeInTheDocument();
  });
  it("shows the IDX mark for another broker, and the status word for a lost home", () => {
    render(<PursuitCard {...view} photo={null} courtesy="Example Realty (fictional)" step={null} statusLabel="Lost" />);
    expect(screen.getByRole("img", { name: "IDX listing" })).toBeInTheDocument();
    expect(screen.getByText(/Listing courtesy of Example Realty \(fictional\)/)).toBeInTheDocument();
    expect(screen.getByText("Lost")).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
  });
});
