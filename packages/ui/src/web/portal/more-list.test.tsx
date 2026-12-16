import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MoreList } from "./MoreList";

const groups = [
  { label: "Your home", items: [{ key: "home-value", label: "Home value", href: "/sell", description: "See what your home could sell for" }] },
  { items: [{ key: "account", label: "Account and alerts", href: "/my/account", description: "Email, phone and notifications" }] },
];

describe("MoreList", () => {
  it("renders each group as a labelled list and each row as a link with its description", () => {
    render(<MoreList groups={groups} />);
    const group = screen.getByRole("group", { name: "Your home" });
    expect(within(group).getByRole("link", { name: /Home value\s*See what your home could sell for/ })).toHaveAttribute("href", "/sell");
    expect(screen.getAllByRole("list")).toHaveLength(2);
    expect(screen.getByRole("link", { name: /Account and alerts/ }).className).toMatch(/min-h-\[(4[4-9]|[5-9]\d)px\]/);
  });
  it("skips empty groups", () => {
    render(<MoreList groups={[{ label: "Assistant", items: [] }, groups[1]!]} />);
    expect(screen.queryByText("Assistant")).not.toBeInTheDocument();
  });
});
