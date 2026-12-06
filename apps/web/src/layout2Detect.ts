// What `layout@2` computes on a page's pixels (docs/stages/layout.md), run in the page image worker
// (pageImageWorker.ts) and kept there for the page being laid out (`LayoutPage`): the staves found on the page as
// rasterized, moved onto the straightened page; the seeded search near the model's positions (moved back onto the page
// as rasterized and the result onto the straightened one); each system's strip, code's proposal, and the snapping of
// the model's positions (layout2.ts's `Snapper`). Pure functions of images, so they run in Node's tests too.

import {
  cutSystem,
  deskew,
  findPageStaves,
  findStaffNear,
  linesBesideAt,
  type MusicWidth,
  type PageStaff,
  proposeSystem,
  type RgbaImage,
  snapBarLine,
  snapRightEdge,
  straightenStaff,
  type SystemInk,
  systemInk,
  unstraightenPoint,
} from "@score3ly/imaging";
import { roundTo } from "@score3ly/core";
import type { FoundStaff, Snapper, StripPlace } from "./layout2.ts";

// A page being laid out: as rasterized (where the ink is read), straightened by its angle (where the strips are cut and
// every position lies), and the systems prepared so far, by their index on the page.
export type LayoutPage = {
  raster: RgbaImage;
  straight: RgbaImage;
  angle: number | null;
  music: MusicWidth | null;
  systems: Map<number, SystemInk>;
};

const found = (s: PageStaff): FoundStaff => ({ center: s.center, height: s.height, angle: s.angle });

// Opens a page: straightens it as `deskew` does for its recipe (pageImageWorker.ts's `derive`, the same pixels), and
// finds its staves on the page as rasterized, moved onto the straightened page.
export function openLayoutPage(raster: RgbaImage, angle: number | null): { page: LayoutPage; staves: FoundStaff[] } {
  const straight = angle === null ? raster : deskew(raster, angle);
  const { staves, music } = findPageStaves(raster);
  const moved = angle === null ? staves : staves.map((s) => straightenStaff(s, angle, raster.width, raster.height));
  return { page: { raster, straight, angle, music, systems: new Map() }, staves: moved.map(found) };
}

// The staff nearest each seed (the row of a staff's middle line where it crosses the page's middle, as a fraction of the
// straightened page's height, as the model gave it), searched on the page as rasterized: the seed moved there, the staff
// found moved back. Staves at about the `exclude`d rows (on the straightened page: those the model rejected) are skipped.
export function staffNear(page: LayoutPage, seeds: number[], exclude: number[] = []): (FoundStaff | null)[] {
  const { raster, angle, music } = page;
  const { width: W, height: H } = raster;
  const onRaster = (row: number) => (angle === null ? row : (unstraightenPoint((W - 1) / 2, row * H - 0.5, angle, W, H)[1] + 0.5) / H);
  const skipped = exclude.map(onRaster);
  return seeds.map((seed) => {
    const staff = findStaffNear(raster, onRaster(seed), { music, exclude: skipped });
    if (!staff) return null;
    return found(angle === null ? staff : straightenStaff(staff, angle, W, H));
  });
}

// A staff as the detection takes it.
const pageStaff = (s: FoundStaff): PageStaff => ({ ...s, strips: 1, pass: 0 });

// What a system's preparation gives: code's proposal (fractions of the strip), where the strip lies (its box on the
// straightened page, for its image's recipe, and in pixels), and a staff space as a fraction of the strip's width.
export type PreparedSystem = {
  proposal: { box: { left: number; right: number; top: number; bottom: number }; barLines: number[]; end: "stroke" | "lines" | "none" };
  stripBox: { left: number; right: number; top: number; bottom: number };
  strip: StripPlace;
  staffSpace: number;
};

// Cuts a system's strip and reads its ink (kept for the snapping), and proposes its layout. `staves` are the system's,
// `above` and `below` the neighbouring systems' nearest staves (null at the page's edge), on the straightened page.
export function prepareSystem(page: LayoutPage, index: number, staves: FoundStaff[], above: FoundStaff | null, below: FoundStaff | null): PreparedSystem {
  const strip = cutSystem(page.straight, staves.map(pageStaff), above && pageStaff(above), below && pageStaff(below));
  const si = systemInk(page.raster, page.angle, strip);
  page.systems.set(index, si);
  const proposal = proposeSystem(si, { within: page.music });
  const H = page.straight.height;
  return {
    proposal: { box: proposal.box, barLines: proposal.barLines, end: proposal.end },
    // Half a pixel inside its first and last rows: cropping by it gives exactly the strip's rows (crop.ts rounds out).
    stripBox: { left: 0, right: 1, top: roundTo((strip.y + 0.5) / H, 6), bottom: roundTo((strip.y + strip.image.height - 0.5) / H, 6) },
    strip: { y: strip.y, height: strip.image.height, pageHeight: page.straight.height },
    staffSpace: roundTo(si.staffHeight / 4 / strip.image.width, 5),
  };
}

// The snapping on a prepared system's strip.
export function snapperOf(si: SystemInk, staffSpace: number): Snapper {
  return {
    staffSpace,
    barLine: (x, o = {}) => snapBarLine(si, x, o),
    rightEdge: (x, o = {}) => snapRightEdge(si, x, o),
    oldEdge: (x, side) => {
      const at = snapBarLine(si, x, { distance: 0.005 });
      return at !== null && linesBesideAt(si, at, side) && linesBesideAt(si, at, side === 1 ? -1 : 1) ? at : null;
    },
  };
}
