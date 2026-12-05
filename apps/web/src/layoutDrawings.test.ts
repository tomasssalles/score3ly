import { test } from "node:test";
import assert from "node:assert/strict";
import { LAYOUT_BAND_COLOR } from "@score3ly/imaging";
import type { PageLayout2 } from "./layout2.ts";
import { flagText, stavesPage, systemStrips, unconfirmedText } from "./layoutDrawings.ts";
import { pageRecipe, stavesDrawingRecipe, straightRecipe, systemDrawingRecipe } from "./recipes.ts";

const LIMIT = { maxLongEdge: 1568, maxPixels: 1_150_000 };

function stored(systems: number, overrides: Partial<PageLayout2> = {}): PageLayout2 {
  const detail = (k: number) => ({
    strip: { top: 0.1 * k, bottom: 0.1 * k + 0.12 },
    drawn: { box: { left: 0.05, right: 0.95, top: 0.2, bottom: 0.8 }, barLines: [0.5] },
    rounds: 1,
    flagged: k === 1,
    note: k === 1 ? "The box cuts a slur." : "",
  });
  return {
    angle: 0.3,
    severelySkewed: false,
    systems: Array.from({ length: systems }, (_, k) => ({ box: { left: 0.05, right: 0.95, top: 0.1 * k, bottom: 0.1 * k + 0.08 }, barLines: [] })),
    flagged: false,
    note: "",
    rounds: 3,
    bandColor: "#80c0ff",
    limit: LIMIT,
    music: { from: 0.04, to: 0.96 },
    staves: [],
    stavesDrawn: [
      { center: 0.2, height: 0.03, angle: 0, confirmed: true },
      { center: 0.3, height: 0.03, angle: 0, confirmed: false },
      { center: 0.4, height: 0.03, angle: 0, confirmed: true },
    ],
    stavesRounds: 2,
    stavesFlagged: false,
    stavesNote: "",
    systemDetails: Array.from({ length: systems }, (_, k) => detail(k)),
    ...overrides,
  };
}

// The same recipes as the stage's (runLayout2.ts), so that the drawings come from the device's cache.
test("Staves: the page's last drawing by the stage's recipe, the staves drawn where the model put them, the flag", () => {
  const recipe = pageRecipe("ab".repeat(32), 2, 300, "5.0.0");
  const layout = stored(2);
  const page = stavesPage(2, recipe, layout);
  assert.deepEqual(page.drawing, stavesDrawingRecipe(straightRecipe(recipe, 0.3), layout.stavesDrawn, layout.music, LIMIT, [0x80, 0xc0, 0xff]));
  assert.deepEqual(page.unconfirmed, [2]);
  assert.equal(page.flag, null);
  assert.equal(stavesPage(2, recipe, stored(2, { stavesFlagged: true, stavesNote: "Staff 2 is a heading." })).flag, "Flagged for a check: Staff 2 is a heading.");
  // A colour that can't be read: the default.
  assert.deepEqual(stavesPage(2, recipe, stored(1, { bandColor: "pink" })).drawing.color, LAYOUT_BAND_COLOR);
});

test("Systems: numbered from page to page, each strip the page's full width, flagged with the model's note", () => {
  const recipes = [1, 2].map((p) => pageRecipe("ab".repeat(32), p, 300, "5.0.0"));
  const layouts = [stored(2), stored(3, { angle: null })];
  const strips = systemStrips([
    { page: 1, recipe: recipes[0], layout: layouts[0] },
    { page: 2, recipe: recipes[1], layout: layouts[1] },
  ]);
  assert.deepEqual(strips.map((s) => [s.number, s.page]), [[1, 1], [2, 1], [3, 2], [4, 2], [5, 2]]);
  const detail = layouts[1].systemDetails[2];
  assert.deepEqual(
    strips[4].drawing,
    systemDrawingRecipe(straightRecipe(recipes[1], null), { left: 0, right: 1, top: detail.strip.top, bottom: detail.strip.bottom }, detail.drawn, LIMIT, [0x80, 0xc0, 0xff]),
  );
  assert.deepEqual(strips.map((s) => s.flag), [null, "Flagged for a check: The box cuts a slur.", null, "Flagged for a check: The box cuts a slur.", null]);
});

test("the texts: the staves not found, the flag", () => {
  assert.equal(unconfirmedText([]), null);
  assert.equal(unconfirmedText([7]), "Staff 7 wasn't found on the page: it is drawn where the model put it.");
  assert.equal(unconfirmedText([3, 7]), "Staves 3 and 7 weren't found on the page: they are drawn where the model put them.");
  assert.equal(unconfirmedText([1, 3, 7]), "Staves 1, 3 and 7 weren't found on the page: they are drawn where the model put them.");
  assert.equal(flagText(true, ""), "Flagged for a check");
  assert.equal(flagText(false, "anything"), null);
});
