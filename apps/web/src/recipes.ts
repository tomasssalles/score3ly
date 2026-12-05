// What every image is made from (docs/images.md §8.6): the recipes, and the one place that builds them. A recipe's key
// (its canonical JSON's hash) is the image's key in the device's cache and the key its fingerprint is stored under,
// every LLM request names its images by it, and each LLM stage's key holds its images' recipe: a recipe built two ways
// would split all of them. pageImages.ts makes the images; this module only says what they are.

import type { Box, LayoutSystem } from "@score3ly/core";
import {
  CROP_VERSION,
  DESKEW_VERSION,
  DRAW_VERSION,
  FIND_SKEW_VERSION,
  LAYOUT_DETECTION_VERSION,
  LAYOUT_DRAWING_VERSION,
  PAGE_IMAGE_VERSION,
  ROTATE_VERSION,
  SCALE_VERSION,
  type Rgb,
  type SizeLimit,
  type StaffToDraw,
  type SystemToDraw,
} from "@score3ly/imaging";
import { pageOptions, type EngraveConfig } from "./engravePage.ts";
import { RASTERIZE_VERSION } from "./rasterize.ts";
import { RENDERING_VERSION, VEROVIO_VERSION } from "./rendering.ts";
import { boxesOnCrop } from "./transcription.ts";
import type { StoredIssue } from "./issues.ts";

// The versions of our image code (packages/imaging), by operation: the page images (in their recipe, so in every
// image's), finding the skew (in `skew_analysis`'s key), the deskew decision (in `layout`'s, where the angle is
// decided), and the operations an LLM stage's image recipe (in its stage key) names when its images go through them.
export const IMAGE_VERSIONS = {
  pageImage: PAGE_IMAGE_VERSION,
  findSkew: FIND_SKEW_VERSION,
  scale: SCALE_VERSION,
  crop: CROP_VERSION,
  deskew: DESKEW_VERSION,
  rotate: ROTATE_VERSION,
  draw: DRAW_VERSION,
  // `layout@2`'s: its drawings (imaging's layoutDrawing.ts) and what code detects on the pages (layoutDetection.ts),
  // which decides what is drawn and so what is asked.
  layoutDrawing: LAYOUT_DRAWING_VERSION,
  layoutDetection: LAYOUT_DETECTION_VERSION,
};

export function imageVersions<K extends keyof typeof IMAGE_VERSIONS>(...operations: K[]): Pick<typeof IMAGE_VERSIONS, K> {
  return Object.fromEntries(operations.map((o) => [o, IMAGE_VERSIONS[o]])) as Pick<typeof IMAGE_VERSIONS, K>;
}

// A page image (`rasterize`). pdf.js's version is part of it (another version may draw vector pages differently), and
// so is our page image code's (`pageImage`, imaging's pdfPages.ts). Stored by `rasterize`, and read back by every
// stage after it: a page recipe stored before `pageImage` was in it has none (and keeps its key).
export type PageRecipe = { step: "rasterize"; version: number; pdf: string; page: number; dpi: number; pdfjs: string; pageImage?: number };

export function pageRecipe(pdfSha256: string, page: number, dpi: number, pdfjsVersion: string): PageRecipe {
  return { step: "rasterize", version: RASTERIZE_VERSION, pdf: pdfSha256, page, dpi, pdfjs: pdfjsVersion, pageImage: PAGE_IMAGE_VERSION };
}

// A page image straightened by the angle its lines give (§8.4), or not at all (null: the image is the page image).
// `rotate` is the rotation code's version. The decision's version isn't in it (dec. 6 of the code review): the angle
// is the decision, made by `layout`, whose stage key holds that version (`IMAGE_VERSIONS.deskew`).
export type StraightRecipe = { page: PageRecipe; angle: number | null; rotate: number };

export function straightRecipe(page: PageRecipe, angle: number | null): StraightRecipe {
  return { page, angle, rotate: ROTATE_VERSION };
}

// The recipe of the image a straightened page is: with no angle, the page image's (pageImages.ts makes no image of its
// own then, so a fingerprint is kept and checked under the page image's key).
export function straightImageRecipe(straight: StraightRecipe): PageRecipe | StraightRecipe {
  return straight.angle === null ? straight.page : straight;
}

// A straightened page shrunk to a model's limits (`layout`, `analyze`). `scale` is the scaling code's version.
export type ModelPageRecipe = { straight: StraightRecipe; limit: SizeLimit; scale: number };

export function modelPageRecipe(straight: StraightRecipe, limit: SizeLimit): ModelPageRecipe {
  return { straight, limit, scale: SCALE_VERSION };
}

// A part of a straightened page shrunk to a model's limits: the system and stretch crops the music stages send, and the
// Transcription shows. The box is a fraction of the straightened page, margins included (crops.ts).
export type CropRecipe = { straight: StraightRecipe; box: Box; crop: number; limit: SizeLimit; scale: number };

export function cropRecipe(straight: StraightRecipe, box: Box, limit: SizeLimit): CropRecipe {
  return { straight, box, crop: CROP_VERSION, limit, scale: SCALE_VERSION };
}

// The image sent to a model with its layout drawn on it, for it to check (`layout`'s rounds).
export type DrawnPageRecipe = { page: ModelPageRecipe; systems: LayoutSystem[]; draw: number };

export function drawnPageRecipe(page: ModelPageRecipe, systems: LayoutSystem[]): DrawnPageRecipe {
  return { page, systems, draw: DRAW_VERSION };
}

// `layout@2`'s phase 1 (docs/tasks.md, "Layout in two phases"): the straightened page, shrunk with its rulers to a
// model's limits, with each staff drawn as a numbered band from `from` to `to` (fractions of the page's width) in the
// band colour. `drawing` and `scale` are the drawing code's and the scaling code's versions.
export type StavesDrawingRecipe = {
  straight: StraightRecipe;
  staves: StaffToDraw[];
  from: number;
  to: number;
  limit: SizeLimit;
  color: Rgb;
  drawing: number;
  scale: number;
};

export function stavesDrawingRecipe(straight: StraightRecipe, staves: StaffToDraw[], music: { from: number; to: number } | null, limit: SizeLimit, color: Rgb): StavesDrawingRecipe {
  return { straight, staves, from: music?.from ?? 0, to: music?.to ?? 1, limit, color, drawing: LAYOUT_DRAWING_VERSION, scale: SCALE_VERSION };
}

// `layout@2`'s phase 2: a system's strip (`strip`, a box on the straightened page, its full width), shrunk with its
// rulers to a model's limits, with a layout drawn on it (fractions of the strip) in the band colour.
export type SystemDrawingRecipe = {
  straight: StraightRecipe;
  strip: Box;
  layout: SystemToDraw;
  limit: SizeLimit;
  color: Rgb;
  crop: number;
  drawing: number;
  scale: number;
};

export function systemDrawingRecipe(straight: StraightRecipe, strip: Box, layout: SystemToDraw, limit: SizeLimit, color: Rgb): SystemDrawingRecipe {
  return { straight, strip, layout, limit, color, crop: CROP_VERSION, drawing: LAYOUT_DRAWING_VERSION, scale: SCALE_VERSION };
}

// A crop sent to a model with boxes drawn on it, each labelled (`review`, `apply_review`: the issues on the crop, by
// their ids). The boxes are fractions of the crop.
export type MarkedCropRecipe = { crop: CropRecipe; boxes: Box[]; labels: string[]; draw: number };

// The crop of a page with the boxes of the issues that fall on it.
export function markedCropRecipe(crop: CropRecipe, page: number, issues: Iterable<StoredIssue>): MarkedCropRecipe {
  const notes = [...issues].map((issue) => ({ key: `issue-${issue.id}`, boxes: issue.boxes, kind: "issue" as const, issue }));
  const on = boxesOnCrop(notes, page, crop.box);
  return {
    crop,
    boxes: on.map((b) => b.box),
    labels: on.map((b) => (b.note.kind === "issue" ? String(b.note.issue.id) : "")),
    draw: DRAW_VERSION,
  };
}

// A page sent to a model with its layout drawn on it, labelled for `analyze` (systems numbered in the whole score from
// `first`, bar lines numbered), in colour or gray (docs/stages/analyze.md).
export type LayoutPageRecipe = {
  page: ModelPageRecipe;
  systems: LayoutSystem[];
  first: number;
  barLineNumbers: boolean;
  gray: boolean;
  draw: number;
};

export function layoutPageRecipe(page: ModelPageRecipe, systems: LayoutSystem[], first: number, gray: boolean): LayoutPageRecipe {
  return { page, systems, first, barLineNumbers: true, gray, draw: DRAW_VERSION };
}

// Our PDF code's version: a change of how the engraving's pages become a PDF makes it anew.
export const PDF_VERSION = 1;

// `engrave`'s PDF (docs/stages/engrave.md): the MEI, the page size, Verovio's options for it, and the versions of the
// code that make it. Stored as `engrave`'s output, and read back for its artifact (the MEI and the page size); the PDF
// is always made by today's code, which a stored recipe of other versions or options doesn't describe (decided: such
// a stage stays shown as done).
export type PdfRecipe = { mei: string; config: EngraveConfig; options: Record<string, unknown>; verovio: string; rendering: number; pdf: number };

export function pdfRecipe(meiSha256: string, config: EngraveConfig): PdfRecipe {
  return { mei: meiSha256, config, options: pageOptions(config), verovio: VEROVIO_VERSION, rendering: RENDERING_VERSION, pdf: PDF_VERSION };
}
