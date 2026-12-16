import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { AgentCard } from "../session";
import { AgentContactCard } from "./AgentContactCard";

const DB = "https://db.example.co";
const PHOTO = "0b6c5c1e-1111-4222-8333-444455556666/headshot.jpg";
const agent: AgentCard = { slug: "pat-example", display_name: "Pat Example", title: "Realtor", phone: "(650) 555-0100", email: "pat@example.test", photo_path: PHOTO };
const html = (a: AgentCard | null) => renderToStaticMarkup(createElement(AgentContactCard, { agent: a, supabaseUrl: DB }));
const MESSAGE = /<a[^>]*href="\/my\/messages"[^>]*>.*?Message.*?<\/a>/s;

describe("AgentContactCard", () => {
  it("has no Message button on the Messages page (redesign stage 5)", () => {
    expect(renderToStaticMarkup(createElement(AgentContactCard, { agent, supabaseUrl: DB, showMessage: false }))).not.toMatch(MESSAGE);
    expect(renderToStaticMarkup(createElement(AgentContactCard, { agent: null, supabaseUrl: DB, showMessage: false }))).not.toMatch(MESSAGE);
  });
  it("shows the agent's uploaded photo, a Message button and the phone", () => {
    const out = html(agent);
    expect(out).toContain(`src="${DB}/storage/v1/object/public/agent-photos/${PHOTO}"`);
    expect(out).toContain('alt="Photo of Pat Example"');
    expect(out).toMatch(MESSAGE);
    expect(out).toContain('href="tel:6505550100"');
    expect(out).toMatch(/<a href="\/team\/pat-example" class="[^"]*\bpy-1\b/); // a 24 px target
  });
  it("falls back to initials, never to another site's headshot", () => {
    const out = html({ ...agent, photo_path: null });
    expect(out).not.toContain("<img");
    expect(out).toContain(">PE<");
  });
  it("shows the team, with Message, when no agent is assigned", () => {
    const out = html(null);
    expect(out).toContain("Your team");
    expect(out).toMatch(MESSAGE);
    expect(out).toContain('href="tel:');
  });
});
