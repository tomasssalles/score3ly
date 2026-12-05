// `layout`'s config in its two-phase design (layout@2, docs/tasks.md, "Layout in two phases"; layout2.ts): the model
// config, and the colour of the bands its drawings are made with. A module of its own: steps.ts reads it, and every visit
// loads steps.ts, but not the stage's code.

import { LAYOUT_BAND_COLOR, type Rgb } from "@score3ly/imaging";

// The step's version for the two-phase design. The design calls it `layout@2`, but versions 2 and 3 of the step were
// taken by the first design's changes (layout.ts, LAYOUT_VERSION), and a stored version must mean one thing: so 4.
// Stages run under 1 to 3 keep running the first design (runners.ts), new and re-run stages this one.
export const LAYOUT2_VERSION = 4;

// Whether a stage runs the first design: it was started under one of its versions (a failed or interrupted run resumed,
// or retried). A planned stage has no version yet, and runs this one.
export const runsFirstLayout = (stepVersion: number | null) => stepVersion !== null && stepVersion < LAYOUT2_VERSION;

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
