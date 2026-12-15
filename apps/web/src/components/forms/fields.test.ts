import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { colors, contrastRatio } from "@vabrato/ui";
import { SelectField, TextArea, TextField } from "./fields";

// What a visitor types must be readable on the panel the form sits on:
// white for the light tone, navy for the dark tone (the listing page's
// "Schedule a private tour" card). WCAG 2.2 AA: 4.5:1 for text (1.4.3) and
// 3:1 for the focus underline, the only focus indicator (1.4.11, 2.4.7).

const PANEL = { light: colors.white, dark: colors.navy } as const;

/** The control's own classes (input, textarea or select). */
function controlClasses(el: ReactElement): string[] {
  const html = renderToStaticMarkup(el);
  const m = html.match(/<(?:input|textarea|select)\b[^>]*\bclass="([^"]*)"/);
  if (!m?.[1]) throw new Error(`no control in: ${html}`);
  return m[1].split(/\s+/);
}

/** Hex colour of a design-token class such as `text-ink` or `focus:border-white`. */
function colorOf(classes: string[], prefix: string): string {
  for (const c of classes) {
    if (!c.startsWith(prefix)) continue;
    const token = c.slice(prefix.length);
    if (token in colors) return colors[token as keyof typeof colors];
  }
  throw new Error(`no ${prefix}<color token> in: ${classes.join(" ")}`);
}

const fields = {
  "text field": (tone?: "light" | "dark") => createElement(TextField, { label: "Name", name: "name", tone }),
  "text area": (tone?: "light" | "dark") => createElement(TextArea, { label: "Message", name: "message", tone }),
  "select": (tone?: "light" | "dark") => createElement(SelectField, { label: "Topic", name: "topic", tone } as Parameters<typeof SelectField>[0], createElement("option", null, "Buying")),
};

describe("form fields", () => {
  for (const [name, field] of Object.entries(fields)) {
    for (const tone of ["light", "dark"] as const) {
      it(`${name}: typed text is readable on the ${tone} panel`, () => {
        const text = colorOf(controlClasses(field(tone)), "text-");
        expect(contrastRatio(text, PANEL[tone])).toBeGreaterThanOrEqual(4.5);
      });

      it(`${name}: the focus underline shows on the ${tone} panel`, () => {
        const underline = colorOf(controlClasses(field(tone)), "focus:border-");
        expect(contrastRatio(underline, PANEL[tone])).toBeGreaterThanOrEqual(3);
      });
    }
  }

  it("uses the light tone when none is given", () => {
    expect(controlClasses(fields["text field"]())).toEqual(controlClasses(fields["text field"]("light")));
  });
});
