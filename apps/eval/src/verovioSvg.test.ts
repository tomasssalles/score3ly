import { test } from "node:test";
import assert from "node:assert/strict";
import { hidePlaceholders } from "./verovioSvg.ts";

// Found 2026-12-01: with Verovio 6.4, the engraved PDFs had a black dot at every system's start.
test("Verovio's placeholders are hidden by an attribute, and nothing else is", () => {
  const svg = '<g id="a1" class="sb placeholder"><ellipse cx="1" cy="2" rx="90" ry="90" /></g><g id="b2" class="section placeholder systemMilestone"></g><g id="c3" class="note"></g><g class="placeholders"></g>';
  assert.equal(
    hidePlaceholders(svg),
    '<g id="a1" class="sb placeholder" visibility="hidden"><ellipse cx="1" cy="2" rx="90" ry="90" /></g><g id="b2" class="section placeholder systemMilestone" visibility="hidden"></g><g id="c3" class="note"></g><g class="placeholders"></g>',
  );
});
