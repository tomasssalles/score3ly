// `layout`'s config in its two-phase design (layout@2, docs/tasks.md, "Layout in two phases"; layout2.ts): the model
// config, and the colour of the bands its drawings are made with. A module of its own: steps.ts reads it, and every visit
// loads steps.ts, but not the stage's code.

import { LAYOUT_BAND_COLOR, type Rgb } from "@score3ly/imaging";

// The drawings' colour unless the stage's config says otherwise (drawn on the pages for the model, like the layout's
// box colours: not a token of the themes).
export const DEFAULT_BAND_COLOR = hexOf(LAYOUT_BAND_COLOR);

export type Layout2Config = { modelConfigId: string; bandColor: string };

export function layout2ConfigOf(stored: Record<string, unknown> | null): Layout2Config {
  const color = typeof stored?.bandColor === "string" ? stored.bandColor.trim().toLowerCase() : "";
  return {
    modelConfigId: typeof stored?.modelConfigId === "string" ? stored.modelConfigId : "",
    bandColor: rgbOf(color) ? color : DEFAULT_BAND_COLOR,
  };
}

export function bandColorError(color: string): string | null {
  return rgbOf(color.trim().toLowerCase()) ? null : `Give the colour as "#rrggbb", e.g. "${DEFAULT_BAND_COLOR}".`;
}

// "#rrggbb" as a colour, or null.
export function rgbOf(hex: string): Rgb | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(hex);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
}

export function hexOf(color: Rgb): string {
  return `#${color.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}
