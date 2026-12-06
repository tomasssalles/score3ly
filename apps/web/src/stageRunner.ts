// Running a stage in the browser (docs/overview.md §5.5, docs/database.md): the step's code says what the stage's items are and how
// each is made; this does the rest. It starts the stage (or finds a finished one with the same key and stops
// there), skips the items a failed run already recorded, records each output as soon as it is made, with how long the
// item took and what it found in the caches (itemTiming.ts), reports progress, sends a heartbeat once a minute, and
// finishes the stage: done, or failed with the error.

import {
  fetchJsonContent,
  finishStage,
  recordOutputs,
  releaseStage,
  sendHeartbeat,
  startStage,
  type ApiPipeline,
  type ApiStage,
  type NewOutput,
  type Project,
  type StageStart,
} from "./api.ts";
import { timed } from "./itemTiming.ts";
import type { ItemProgress } from "./callProgress.ts";
import { errorText } from "@score3ly/core";

// The reason a run's signal is aborted with when the user leaves the project (usePipelineRun): the run is given up,
// and the stage released (docs/database.md, "An interrupted run"). Aborted for any other reason (Stop), it isn't: Stop
// ends it.
export const LEAVING = "leaving the project";

// The releases sent so far, until each is answered: the home waits for them before it loads the projects, so that its
// card of the project just left says "interrupted", not still running.
let releasing: Promise<void> = Promise.resolve();
export function released(): Promise<void> {
  return releasing;
}

export type StageRun = {
  project: Project;
  stage: ApiStage;
  pipeline: ApiPipeline; // the project's pipeline as stored, for the stage's inputs
  signal: AbortSignal; // aborted when the user stops the stage, or with `LEAVING` when the user leaves the project
  progress: (fraction: number) => void;
  item?: (item: ItemProgress) => void; // the item it works on, and the characters received for it (callProgress.ts)
};

// A stage that can't start, e.g. a page selection beyond the PDF's last page: a precondition the user has to meet first.
// Nothing has been recorded.
export class CannotStart extends Error {}

// The Worker's refusals of a start (the stage started elsewhere meanwhile, its model config deleted): nothing has been
// recorded either, and the stage stays as it is.
const startRefusals = new WeakSet<object>();

// Whether an error a run ended with before its start is the stage's failure, to be recorded on it (decided 2026-11-17,
// the code review, 06 #8): any but a `CannotStart` and the Worker's refusal of the start. (`runPlan` records the errors
// after the start itself.)
export function failsTheStage(err: unknown): boolean {
  return !(err instanceof CannotStart) && !(typeof err === "object" && err !== null && startRefusals.has(err));
}

// An item and how it is made. `also`: further outputs made with it (e.g. `layout`'s phases, docs/stages/layout.md),
// recorded in the same request just before it, so that they are there exactly when it is: a resumed run skips them
// with it. The item's timing is on its own output only.
export type StageItem = {
  item: string;
  type: string;
  make: () => Promise<Omit<NewOutput, "item" | "type" | "timing"> & { also?: Omit<NewOutput, "timing">[] }>;
};

// One of the stage's outputs once its items are done: made in this run, or recorded by an earlier one that failed or
// was interrupted (an item's `also` outputs only when made in this run).
export type FinalOutput = { item: string; type: string; contentSha256: string | null; recipe: unknown };

// The note is the card's short result, e.g. "12 pages": text, or computed once the items are done, from the stage's
// final outputs (all of them, not only this run's: a resumed run makes only the missing items).
export type StagePlan = StageStart & { items: StageItem[]; note: string | ((outputs: FinalOutput[]) => string | Promise<string>) };

// The stored JSON of the outputs of one type, in their order: from `made` (what this run made, by item) where it is
// there, else fetched.
export function contentsOf<T>(outputs: FinalOutput[], type: string, made: ReadonlyMap<string, T>): Promise<T[]> {
  return Promise.all(
    outputs
      .filter((o) => o.type === type)
      .map(async (o) => made.get(o.item) ?? ((await fetchJsonContent(o.contentSha256!)) as T)),
  );
}

// The stored JSON of a stage's outputs of one type, by item: what a failed or interrupted run recorded, which a runner
// loads before it resumes (the answers so far, the state the next item starts from).
export async function recordedContent<T>(stage: ApiStage, type: string): Promise<Map<string, T>> {
  const outputs = stage.outputs.filter((o) => o.type === type && o.contentSha256);
  return new Map(await Promise.all(outputs.map(async (o) => [o.item, (await fetchJsonContent(o.contentSha256!)) as T] as const)));
}

const HEARTBEAT_MS = 60 * 1000;

export async function runPlan(run: StageRun, plan: StagePlan): Promise<void> {
  const { project, stage, signal } = run;
  const { items, note, ...start } = plan;
  const started = await startStage(project, stage.id, start).catch((err: unknown) => {
    if (typeof err === "object" && err !== null) startRefusals.add(err);
    throw err;
  });
  if (started.reused) return;
  const { runId } = started;
  // A failed or interrupted run's outputs stay: only the missing items are made. Unless that run had another key (the
  // app was updated meanwhile): then the Worker dropped them, and every item is made again.
  const recorded = new Map(started.keptOutputs ? stage.outputs.map((o) => [`${o.type}\u0000${o.item}`, o]) : []);
  const final: FinalOutput[] = [];
  const heartbeat = setInterval(() => sendHeartbeat(project, stage.id, runId).catch(() => {}), HEARTBEAT_MS);
  // Left mid-run: the stage is released at once, not when the item being made ends (images can't be cancelled).
  const release = () => {
    clearInterval(heartbeat);
    if (signal.reason === LEAVING) {
      const release = releaseStage(project, stage.id, runId).catch(() => {});
      releasing = Promise.all([releasing, release]).then(() => {});
    }
  };
  if (signal.aborted) release();
  else signal.addEventListener("abort", release, { once: true });
  try {
    for (const [i, item] of items.entries()) {
      if (signal.aborted) return;
      const earlier = recorded.get(`${item.type}\u0000${item.item}`);
      if (earlier) final.push(earlier);
      else {
        run.item?.({ item: item.item, chars: null });
        const { value: made, timing } = await timed(item.make);
        if (signal.aborted) return;
        const { also = [], ...output } = made;
        await recordOutputs(project, stage.id, [...also, { ...output, item: item.item, type: item.type, timing }], runId);
        for (const o of also) final.push({ item: o.item, type: o.type, contentSha256: o.contentSha256 ?? null, recipe: o.recipe ?? null });
        final.push({ item: item.item, type: item.type, contentSha256: output.contentSha256 ?? null, recipe: output.recipe ?? null });
      }
      run.progress((i + 1) / items.length);
    }
    if (!signal.aborted) {
      const text = typeof note === "function" ? await note(final) : note;
      if (!signal.aborted) await finishStage(project, stage.id, { status: "done", note: text }, runId);
    }
  } catch (err) {
    if (signal.aborted) return;
    const message = errorText(err);
    await finishStage(project, stage.id, { status: "failed", error: message }, runId).catch(() => {});
  } finally {
    clearInterval(heartbeat);
    signal.removeEventListener("abort", release);
  }
}
