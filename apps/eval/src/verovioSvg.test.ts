import { test } from "node:test";
import assert from "node:assert/strict";
import { forPdfkit, hidePlaceholders } from "./verovioSvg.ts";

// Found 2026-12-01: with Verovio 6.4, the engraved PDFs had a black dot at every system's start.
test("Verovio's placeholders are hidden by an attribute, and nothing else is", () => {
  const svg = '<g id="a1" class="sb placeholder"><ellipse cx="1" cy="2" rx="90" ry="90" /></g><g id="b2" class="section placeholder systemMilestone"></g><g id="c3" class="note"></g><g class="placeholders"></g>';
  assert.equal(
    hidePlaceholders(svg),
    '<g id="a1" class="sb placeholder" visibility="hidden"><ellipse cx="1" cy="2" rx="90" ry="90" /></g><g id="b2" class="section placeholder systemMilestone" visibility="hidden"></g><g id="c3" class="note"></g><g class="placeholders"></g>',
  );
});

test("forPdfkit writes Verovio's style sheet rules as attributes, keeping an element's own stroke", () => {
  const svg = '<g class="tempo"><text>Allegro</text></g><g class="dynam"><g class="label"></g></g><path d="M0 0" stroke-width="13" /><rect x="1"/><path d="M1 1" stroke="red" /><g class="placeholder"></g>';
  assert.equal(
    forPdfkit(svg),
    '<g class="tempo" font-weight="bold"><text>Allegro</text></g><g class="dynam" font-style="italic"><g class="label" font-weight="normal"></g></g><path d="M0 0" stroke-width="13"  stroke="currentColor"/><rect x="1" stroke="currentColor"/><path d="M1 1" stroke="red" /><g class="placeholder" visibility="hidden"></g>',
  );
});
