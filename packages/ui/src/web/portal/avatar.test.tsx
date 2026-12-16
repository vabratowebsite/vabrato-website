import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BrandFan } from "../site/BrandFan";
import { HomeIcon, MoreIcon, SlidersIcon } from "../icons";
import { AvatarLink, initials } from "./Avatar";

describe("AvatarLink", () => {
  it("its spoken name starts with the initials it shows (WCAG 2.5.3)", () => {
    render(<AvatarLink initials="OO" label="My profile, signed in as Olive Owner" href="/profile" />);
    expect(screen.getByRole("link")).toHaveAccessibleName("OO, My profile, signed in as Olive Owner");
  });
  it("initials: first and last name, else the one name, else the email", () => {
    expect(initials("Jordan Lee Example", "j@example.test")).toBe("JE");
    expect(initials("Casey", "c@example.test")).toBe("C");
    expect(initials("  ", "pat@example.test")).toBe("P");
  });
  it("is a link with a spoken name and a 44 px target", () => {
    render(<AvatarLink initials="JL" label="Account and alerts, signed in as Jordan Lee" href="/my/account" />);
    const link = screen.getByRole("link", { name: "JL, Account and alerts, signed in as Jordan Lee" });
    expect(link).toHaveAttribute("href", "/my/account");
    expect(link.className).toMatch(/h-11/);
    expect(link.className).toMatch(/w-11/);
    expect(link).not.toHaveAttribute("aria-current");
  });
  it("marks the current page", () => {
    render(<AvatarLink initials="JL" label="Account" href="/my/account" current />);
    expect(screen.getByRole("link", { name: "JL, Account" })).toHaveAttribute("aria-current", "page");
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
