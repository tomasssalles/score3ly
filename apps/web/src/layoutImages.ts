// `layout@2`'s work on a page's pixels in the page image worker (docs/stages/layout.md; layout2Detect.ts;
// its drawings are in pageImages.ts, with the other images by recipe). A module of its own, loaded with the stage's code.

import { errorText } from "@score3ly/core";
import type { SystemAction, SystemAnswer } from "@score3ly/prompts";
import { NOT_OPEN, type FoundStaff, type SystemState } from "./layout2.ts";
import type { PreparedSystem } from "./layout2Detect.ts";
import { images, pageImage } from "./pageImages.ts";
import type { PageRecipe } from "./recipes.ts";

// `layout@2`'s work on one page's pixels, in the worker (layout2Detect.ts): the page is opened there once (decoded,
// straightened, its staves found), and the seeded searches, the systems' proposals and the snapping run on it. If the
// worker was replaced meanwhile (it failed, or another page was opened), the page is opened again, and the systems
// prepared so far again, and the call repeated.
export class LayoutSession {
  private readonly key: string;
  private opened: Promise<{ staves: FoundStaff[]; music: { from: number; to: number } | null }> | null = null;
  private readonly systems = new Map<number, { staves: FoundStaff[]; above: FoundStaff | null; below: FoundStaff | null }>();

  private readonly page: PageRecipe;
  private readonly angle: number | null;

  constructor(page: PageRecipe, angle: number | null) {
    this.page = page;
    this.angle = angle;
    this.key = JSON.stringify([page, angle]);
  }

  private open() {
    this.opened ??= (async () => {
      const bytes = await (await pageImage(this.page)).arrayBuffer();
      return images.ask("layoutOpen", { key: this.key, png: bytes, angle: this.angle }, [bytes]);
    })().catch((err) => {
      this.opened = null;
      throw err;
    });
    return this.opened;
  }

  // A call on the open page, repeated once after opening it again if the worker no longer has it.
  private async onPage<T>(call: () => Promise<T>): Promise<T> {
    await this.open();
    try {
      return await call();
    } catch (err) {
      if (!errorText(err).includes(NOT_OPEN)) throw err;
      this.opened = null;
      await this.open();
      for (const [index, system] of this.systems) await images.ask("layoutSystem", { key: this.key, index, ...system });
      return call();
    }
  }

  // The staves code found on the page, on the straightened page, and where the music is (fractions of its width).
  staves(): Promise<{ staves: FoundStaff[]; music: { from: number; to: number } | null }> {
    return this.open();
  }

  // The staff near each seed, skipping those at about the `exclude`d rows (layout2Detect.ts).
  staffNear(seeds: number[], exclude: number[]): Promise<(FoundStaff | null)[]> {
    return this.onPage(() => images.ask("layoutStaffNear", { key: this.key, seeds, exclude }));
  }

  system(index: number, staves: FoundStaff[], above: FoundStaff | null, below: FoundStaff | null): Promise<PreparedSystem> {
    this.systems.set(index, { staves, above, below });
    return this.onPage(() => images.ask("layoutSystem", { key: this.key, index, staves, above, below }));
  }

  apply(index: number, staffSpace: number, state: SystemState, answer: SystemAnswer): Promise<{ state: SystemState; actions: SystemAction[] }> {
    return this.onPage(() => images.ask("layoutApply", { key: this.key, index, staffSpace, state, answer }));
  }

  async close(): Promise<void> {
    if (this.opened) await images.ask("layoutClose", { key: this.key }).catch(() => null);
    this.opened = null;
  }
}
