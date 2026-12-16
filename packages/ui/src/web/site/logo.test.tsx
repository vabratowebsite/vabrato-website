import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Logo } from "./Logo";

describe("Logo", () => {
  it("sizes the logo file by its height, whatever the page's image reset says", () => {
    // Tailwind's reset sets img { height: auto }, which beats the height attribute.
    render(<Logo src="/brand/vabrato-logo.png" size="sm" />);
    const img = screen.getByRole("img", { name: "Vabrato Real Estate Services" });
    expect(img).toHaveStyle({ height: "42px", width: "auto" });
  });
});
