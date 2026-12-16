import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NextUpCard } from "./NextUpCard";
import { SaleHero } from "./SaleHero";
import { TodoStateList } from "./TodoStateList";

const hero = {
  eyebrow: "Seller portal · 88 Fictional Dr, San Carlos (sample)",
  count: "14",
  text: "days to closing",
  dateLine: "Closing Wednesday, December 30",
  status: { label: "In escrow", tone: "green" as const },
  progress: { done: 3, total: 7 },
  photo: null,
};

describe("SaleHero", () => {
  it("is the page heading, and the countdown reads as one phrase", () => {
    render(<SaleHero {...hero} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^14 days to closing$/);
    expect(screen.getByText("Seller portal · 88 Fictional Dr, San Carlos (sample)")).toBeInTheDocument();
    expect(screen.getByText("Closing Wednesday, December 30")).toBeInTheDocument();
    expect(screen.getByText("3 of 7 steps done")).toBeInTheDocument();
    expect(screen.getByText("In escrow")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull(); // the fan panel and the bar are decorative
  });
  it("shows the home's photo with its text alternative", () => {
    render(<SaleHero {...hero} photo={{ src: "https://photos.example.com/1.jpg", alt: "Front of the home" }} />);
    expect(screen.getByRole("img", { name: "Front of the home" })).toHaveAttribute("src", "https://photos.example.com/1.jpg");
  });
  it("shows a closed sale without a number or progress", () => {
    render(
      <SaleHero
        {...hero}
        count={null}
        text="Closed"
        dateLine="Close of escrow Wednesday, December 30"
        status={{ label: "Closed", tone: "navy" }}
        progress={null}
        headingLevel="h2"
      />,
    );
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(/^Closed$/);
    expect(screen.queryByText(/steps done/)).toBeNull();
  });
});

describe("NextUpCard", () => {
  it("names the next step and its date", () => {
    render(<NextUpCard title="Appraisal contingency removal" date="Fri, Dec 18" />);
    const card = screen.getByRole("region", { name: /Next up/ });
    expect(card).toHaveTextContent("Next up · Fri, Dec 18");
    expect(card).toHaveTextContent("Appraisal contingency removal");
    expect(within(card).queryByRole("link")).toBeNull();
  });
});

describe("TodoStateList", () => {
  it("shows each to-do's state in words and offers nothing to tick", () => {
    render(
      <TodoStateList
        label="Your to-dos"
        items={[
          { title: "Confirm move-out date with movers", due: "Mon, Dec 21", done: false },
          { title: "Sign seller disclosures", due: "Wed, Dec 2", done: true },
        ]}
      />,
    );
    const items = within(screen.getByRole("list", { name: "Your to-dos" })).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("To do: Confirm move-out date with movers");
    expect(items[0]).toHaveTextContent("Mon, Dec 21");
    expect(items[1]).toHaveTextContent("Done: Sign seller disclosures");
    expect(screen.queryByRole("checkbox")).toBeNull();
  });
});
