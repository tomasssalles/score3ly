// `layout`'s config in its two-phase design (layout@2, docs/stages/layout.md; layout2.ts): the model
// config, and the colour of the bands its drawings are made with (one of the presets). A module of its
// own: steps.ts reads it, and every visit loads steps.ts, but not the stage's code.

import type { Rgb } from "@score3ly/imaging";

// The step's version for the two-phase design. The design calls it `layout@2`, but versions 2 and 3 of the step were
// taken by the first design's changes (layout.ts, LAYOUT_VERSION), and a stored version must mean one thing: so 4.
// Stages run under 1 to 3 keep running the first design (runners.ts), new and re-run stages this one.
export const LAYOUT2_VERSION = 4;

// The output types of the two-phase design besides `layout` (layout2.ts, "What is stored"): phase 1's per page, phase
// 2's per system.
export const STAVES_OUTPUT = "layout_staves";
export const SYSTEM_OUTPUT = "layout_system";

// Whether a stage runs the first design: it was started under one of its versions (a failed or interrupted run resumed,
// or retried). A planned stage has no version yet, and runs this one.
export const runsFirstLayout = (stepVersion: number | null) => stepVersion !== null && stepVersion < LAYOUT2_VERSION;

// The bands' colours (decided 2026-12-06, docs/stages/layout.md, "The colour of the bands"): six named presets rather
// than any colour, so that a colour that worked can be picked again exactly (the same stage key: the stage and
// everything after it come from the cache), the prompts can name the colour the model sees, and each was checked once.
// Light, so that the paper under a band isn't darkened much. No yellow: yellowed paper is common. The config stores the
// preset's id; a page's output stores the colour drawn ("#rrggbb"), which its artifacts' drawings are made again with.
// `name`: how the prompts call it ("light magenta bands"). `hint`: when to pick it, shown under the swatches ("Overlay color" in the config form).
export const BAND_COLORS = {
  magenta: { label: "Magenta", rgb: [255, 185, 255], hint: "Magenta suits almost every score, but not pink or purple paper, or red ink." },
  cyan: { label: "Cyan", rgb: [185, 255, 255], hint: "Cyan suits reddish or pink paper and red markings, but not blue ornaments, or blue or green paper." },
  green: { label: "Green", rgb: [195, 255, 185], hint: "Green is for when magenta and cyan both clash, but not for green paper, and it turns olive on yellowed paper." },
  blue: { label: "Blue", rgb: [190, 205, 255], hint: "Blue suits pink or red paper, but turns grayish on yellowed paper." },
  orange: { label: "Orange", rgb: [255, 215, 170], hint: "Orange suits blue or green paper, but is too close to yellowed or brown paper." },
  red: { label: "Red", rgb: [255, 190, 185], hint: "Red suits blue, green or gray paper, but not red ink or markings, or pinkish paper." },
} satisfies Record<string, { label: string; rgb: Rgb; hint: string }>;

export type BandColorId = keyof typeof BAND_COLORS;

export const DEFAULT_BAND_COLOR: BandColorId = "magenta";

const isBandColor = (id: unknown): id is BandColorId => typeof id === "string" && Object.hasOwn(BAND_COLORS, id);

// A preset's colour, and its name in the prompts.
export const bandRgb = (id: BandColorId): Rgb => [...BAND_COLORS[id].rgb];
export const bandColorName = (id: BandColorId): string => BAND_COLORS[id].label.toLowerCase();

export type Layout2Config = { modelConfigId: string; bandColor: BandColorId };

export function layout2ConfigOf(stored: Record<string, unknown> | null): Layout2Config {
  return {
    modelConfigId: typeof stored?.modelConfigId === "string" ? stored.modelConfigId : "",
    bandColor: isBandColor(stored?.bandColor) ? stored.bandColor : DEFAULT_BAND_COLOR,
  };
}

export const bandColorError = (id: string): string | null => (isBandColor(id) ? null : "Pick an overlay color.");

// "#rrggbb" as a colour, or null.
export function rgbOf(hex: string): Rgb | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(hex);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
}

export function hexOf(color: Rgb): string {
  return `#${color.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}
