// The artifacts "Staves" and "Systems" of `layout@2` (docs/stages/layout.md): the drawings the model
// last saw, made again from the stored outputs (`layout_staves` per page, `layout_system` per system) with the same
// recipes as the model's images (recipes.ts), so they come from the device's image cache when it has them, and are drawn
// again when they don't (LayoutDrawingsView.tsx).

import { LAYOUT_BAND_COLOR } from "@score3ly/imaging";
import type { PageStaves, SystemDetail } from "./layout2.ts";
import { rgbOf } from "./layoutConfig.ts";
import { stavesDrawingRecipe, straightRecipe, systemDrawingRecipe, type PageRecipe, type StavesDrawingRecipe, type SystemDrawingRecipe } from "./recipes.ts";

// The note of a page or system the model wasn't satisfied with, as the badge shows it; null when it was.
export const flagText = (flagged: boolean, note: string): string | null => (flagged ? `Flagged for a check${note ? `: ${note}` : ""}` : null);

// A page of "Staves": its last drawing, the staves drawn where the model put them (numbered from 1, as in the drawing),
// and phase 1's flag.
export type StavesPage = { page: number; recipe: PageRecipe; drawing: StavesDrawingRecipe; unconfirmed: number[]; flag: string | null };

export function stavesPage(page: number, recipe: PageRecipe, staves: PageStaves): StavesPage {
  const color = rgbOf(staves.bandColor) ?? LAYOUT_BAND_COLOR;
  return {
    page,
    recipe,
    drawing: stavesDrawingRecipe(straightRecipe(recipe, staves.angle), staves.drawn, staves.music, staves.limit, color),
    unconfirmed: staves.drawn.flatMap((s, i) => (s.confirmed ? [] : [i + 1])),
    flag: flagText(staves.flagged, staves.note),
  };
}

// What the line under a page says about the staves drawn where the model put them.
export function unconfirmedText(numbers: number[]): string | null {
  if (numbers.length === 0) return null;
  if (numbers.length === 1) return `Staff ${numbers[0]} wasn't found on the page: it is drawn where the model put it.`;
  const list = `${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1]}`;
  return `Staves ${list} weren't found on the page: they are drawn where the model put them.`;
}

// A system of "Systems": its number in the whole score, its page, its last drawing, and its flag.
export type SystemStrip = { number: number; page: number; recipe: PageRecipe; drawing: SystemDrawingRecipe; flag: string | null };

// The systems in the score's order (by page, then top to bottom), numbered from page to page as the artifact "Layout"
// numbers them: the stage has an output for every system of its layouts.
export function systemStrips(systems: { page: number; recipe: PageRecipe; detail: SystemDetail }[]): SystemStrip[] {
  return systems.map(({ page, recipe, detail }, i) => ({
    number: i + 1,
    page,
    recipe,
    // The strip as the stage cut it: the page's full width (layout2Detect.ts, `stripBox`).
    drawing: systemDrawingRecipe(
      straightRecipe(recipe, detail.angle),
      { left: 0, right: 1, top: detail.strip.top, bottom: detail.strip.bottom },
      detail.drawn,
      detail.limit,
      rgbOf(detail.bandColor) ?? LAYOUT_BAND_COLOR,
    ),
    flag: flagText(detail.flagged, detail.note),
  }));
}
