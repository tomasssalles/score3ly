// The artifacts "Staves" and "Systems" of `layout@2` (docs/tasks.md, "Layout in two phases"): the drawings the model
// last saw, made again from the stored outputs with the same recipes as the model's images (recipes.ts), so they come
// from the device's image cache when it has them, and are drawn again when it doesn't (LayoutDrawingsView.tsx).

import { LAYOUT_BAND_COLOR } from "@score3ly/imaging";
import { firstNumbers } from "./layout.ts";
import type { PageLayout2 } from "./layout2.ts";
import { rgbOf } from "./layoutConfig.ts";
import { stavesDrawingRecipe, straightRecipe, systemDrawingRecipe, type PageRecipe, type StavesDrawingRecipe, type SystemDrawingRecipe } from "./recipes.ts";

// The note of a page or system the model wasn't satisfied with, as the badge shows it; null when it was.
export const flagText = (flagged: boolean, note: string): string | null => (flagged ? `Flagged for a check${note ? `: ${note}` : ""}` : null);

// A page of "Staves": its last drawing, the staves drawn where the model put them (numbered from 1, as in the drawing),
// and phase 1's flag.
export type StavesPage = { page: number; recipe: PageRecipe; drawing: StavesDrawingRecipe; unconfirmed: number[]; flag: string | null };

export function stavesPage(page: number, recipe: PageRecipe, layout: PageLayout2): StavesPage {
  const color = rgbOf(layout.bandColor) ?? LAYOUT_BAND_COLOR;
  return {
    page,
    recipe,
    drawing: stavesDrawingRecipe(straightRecipe(recipe, layout.angle), layout.stavesDrawn, layout.music, layout.limit, color),
    unconfirmed: layout.stavesDrawn.flatMap((s, i) => (s.confirmed ? [] : [i + 1])),
    flag: flagText(layout.stavesFlagged, layout.stavesNote),
  };
}

// What the line under a page says about the staves drawn where the model put them.
export function unconfirmedText(numbers: number[]): string | null {
  if (numbers.length === 0) return null;
  if (numbers.length === 1) return `Staff ${numbers[0]} wasn't found on the page: it is drawn where the model put it.`;
  const list = `${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1]}`;
  return `Staves ${list} weren't found on the page: they are drawn where the model put them.`;
}

// A system of "Systems": its number in the whole score (numbered from page to page, as the artifact "Layout" numbers
// them), its page, its last drawing, and its flag.
export type SystemStrip = { number: number; page: number; recipe: PageRecipe; drawing: SystemDrawingRecipe; flag: string | null };

export function systemStrips(pages: { page: number; recipe: PageRecipe; layout: PageLayout2 }[]): SystemStrip[] {
  const firsts = firstNumbers(pages.map((p) => ({ page: p.page, systems: p.layout.systems })));
  return pages.flatMap(({ page, recipe, layout }, i) => {
    const color = rgbOf(layout.bandColor) ?? LAYOUT_BAND_COLOR;
    const straight = straightRecipe(recipe, layout.angle);
    return layout.systemDetails.map((detail, k) => ({
      number: firsts[i] + k,
      page,
      recipe,
      // The strip as the stage cut it: the page's full width (layout2Detect.ts, `stripBox`).
      drawing: systemDrawingRecipe(straight, { left: 0, right: 1, top: detail.strip.top, bottom: detail.strip.bottom }, detail.drawn, layout.limit, color),
      flag: flagText(detail.flagged, detail.note),
    }));
  });
}
