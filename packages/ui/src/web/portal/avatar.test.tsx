import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BrandFan } from "../site/BrandFan";
import { HomeIcon, MoreIcon, SlidersIcon } from "../icons";
import { AvatarLink } from "./Avatar";

describe("AvatarLink", () => {
  it("is a link with a spoken name and a 44 px target", () => {
    render(<AvatarLink initials="JL" label="Account and alerts, signed in as Jordan Lee" href="/my/account" />);
    const link = screen.getByRole("link", { name: "Account and alerts, signed in as Jordan Lee" });
    expect(link).toHaveAttribute("href", "/my/account");
    expect(link.className).toMatch(/h-11/);
    expect(link.className).toMatch(/w-11/);
    expect(link).not.toHaveAttribute("aria-current");
  });
  it("marks the current page", () => {
    render(<AvatarLink initials="JL" label="Account" href="/my/account" current />);
    expect(screen.getByRole("link", { name: "Account" })).toHaveAttribute("aria-current", "page");
  });
});

describe("decorative marks", () => {
  it("hides icons and the fan from assistive technology", () => {
    const { container } = render(<><HomeIcon /><MoreIcon /><SlidersIcon /><BrandFan /></>);
    const svgs = [...container.querySelectorAll("svg")];
    expect(svgs).toHaveLength(4);
    for (const s of svgs) expect(s).toHaveAttribute("aria-hidden", "true");
  });
});
