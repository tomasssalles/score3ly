// The project's pipeline as the UI shows it (docs/project-view.md): its stages, first to last, each with its artifacts.
// Built from what the Worker stores (api.ts) and what the code declares about each step (steps.ts).

import type { ChainStage, Who } from "./attribution";
import type { ItemProgress } from "./callProgress";
import type { ApiPipeline, ApiStage, RunMode } from "./api";
import type { EngraveConfig } from "./engravePage.ts";
import type { PageRecipe } from "./recipes.ts";
import { stepInfo } from "./steps.ts";

export type { RunMode } from "./api";

export type { StageKind } from "@score3ly/core";
import { isDroppable, type StageKind } from "@score3ly/core";

export type StageStatus =
  | "done"
  | "running"
  | "failed"
  | "wip" // a manual stage the user is working on, until they finish it
  | "ready" // its turn: it can run (in Manual mode, with its Run button)
  | "planned"; // not its turn yet: shown dimmed

// How a stage's kind and status are named: the kind's icon's title on a card, both in a stage's details.
export const KIND_LABELS: Record<StageKind, string> = {
  ingest: "Ingest",
  computed: "Computed",
  llm: "LLM",
  manual: "Manual",
};

export const STATUS_LABELS: Record<StageStatus, string> = {
  done: "Done",
  running: "Running",
  failed: "Failed",
  wip: "In progress",
  ready: "Ready to run",
  planned: "Planned",
};

export type ArtifactKind = "pdf" | "images" | "json" | "music" | "mei";

// One tile in a stage's card: what the user sees of the stage's outputs (docs/overview.md §5.2). A group of similar
// items (e.g. all the system crops) is one artifact, which the artifact view shows one item after the other.
export type Artifact = {
  id: string; // unique within the project, used in the URL
  title: string;
  kind: ArtifactKind;
  count: number; // 1 for a single item
  item?: "Page" | "System"; // what each item of a group is
  // Page images: what each one is made from, and, for lines drawn over it, the stored lines (read as PageLines: `skew_analysis` stores more, `fix_skew` only them).
  // With `layoutSha256`, the stored layout (a PageLayout): the page straightened as it says, with its boxes.
  // `item` and `parentId` (the output a manual stage corrects) are there for an editor.
  pages?: { page: number; recipe: PageRecipe; linesSha256?: string; layoutSha256?: string; item?: string; parentId?: string }[];
  editor?: { stageId: string; step: string }; // a WIP manual stage's artifact: shown as its step's editor
  // `layout@2`'s drawings as the model last saw them: each page's staves (phase 1, its `layout_staves` outputs), or each
  // system's strip (phase 2, its `layout_system` outputs), in the score's order, each with its page and stored content.
  layoutDrawings?: { view: "staves" | "systems"; items: { page: number; recipe: PageRecipe; sha256: string }[] };
  // `analyze`'s metadata or observations: the stored JSON, shown as a view with links into the pages (`pages`).
  // `parents`: for the forms of `fix_metadata` and `fix_observations`, the outputs of `analyze` they correct.
  analysis?: { view: "metadata" | "observations"; sha256: string; parents?: { metadata?: string; pieces?: string; observations?: string } };
  // `extract`'s Transcription: its systems (their stored extractions, by item: page and index on it), the checks of the
  // whole score, and where the pieces start (for the renderings); `pages` has their pages with their layouts.
  // `chain`: the stages before it that chose or applied answers of its issues, and `who`, this stage, as the view names
  // them ("Review 2"; attribution.ts).
  extraction?: {
    systems: { item: string; sha256: string; index: number }[];
    checksSha256: string | null;
    piecesSha256: string | null;
    chain: ChainStage[];
    who: Who;
    // A review's Transcription: its calls (their stored entries, by item), applied to the issues of the
    // transcription it reviewed; its agreements only once it is `done`.
    review?: { stageId: string; calls: { item: string; sha256: string }[]; done: boolean };
    // An Apply review's Transcription: its calls, for the issues it reverted and changed.
    apply?: { stageId: string; calls: { item: string; sha256: string }[] };
    // A human review's Transcription: what it stored (its entries), applied to the issues of the transcription it
    // reviewed; while WIP, its screen (with the artifact's `editor`).
    human?: { stageId: string; sha256: string | null };
  };
  // `engrave`'s MEI file, with the stage's config for its engraving; shown as the file or as the engraving. Both can be
  // downloaded.
  engraving?: Engraving;
  // `fix_mei`'s MEI: the stage and the ones before it, as stored (its texts are its outputs, or built from
  // theirs). Shown as the MEI view, editable while the stage is WIP (with `editor`).
  fixMei?: { stage: ApiStage; earlier: ApiStage[] };
};

// The MEI file of `build_mei` or `engrave`, with the config of its engraving: shown as the file (`mei`) or as the
// engraved PDF (`pdf`).
export type Engraving = { view: "mei" | "pdf"; meiSha256: string; config: EngraveConfig };

export type Stage = {
  id: string; // unique within the project, used in the URL
  stepId: string;
  step: string; // step id@version
  title: string;
  kind: StageKind;
  status: StageStatus;
  // LLM stages: the model config's name, with " (deleted)" if it was deleted, " (no longer supported)" if the app no
  // longer supports it (docs/llm.md)
  model?: string;
  modelUnusable?: boolean; // the model config was deleted or isn't supported: a stage that hasn't run can't start with it
  seconds?: number; // run time, once done
  cost?: number; // US dollars, LLM stages once done, VAT included
  note?: string; // one short fact about the result, e.g. "3 boxes moved"
  error?: string; // failed stages
  progress: number; // from 0 to 1 while running; known only on the device that runs the stage
  runningHere: boolean; // running on this device (else its progress is unknown here)
  interrupted: boolean; // failed because it stopped running unexpectedly (its heartbeat stopped)
  imagesDiffer: boolean; // while running here: an image it made differs from the one a stored result was computed from (§8.3)
  item?: ItemProgress; // while running here: the item it works on, and the characters received for it
  artifacts: Artifact[]; // in the order of the tiles; shown once the stage is done (or while a manual one is worked on)
  // The id of its main artifact, the one its step names (`StepInfo.main`); null without artifacts.
  main: string | null;
  config: Record<string, string>;
  fixes: { step: string; title: string }[]; // the manual stages that can be added after it, e.g. "Fix skew"
  carried: boolean; // a manual stage carried through a re-run: shown as planned until its turn comes (§5.5)
  droppable: boolean; // not part of the recipe (docs/overview.md §5.5)
  configurable: boolean; // its step has a config form: "Change config" is offered
};

// The card of a manual stage dropped at its turn because its inputs changed (docs/overview.md §5.5): after the stage with
// `afterStageId`, until dismissed.
export type Dropped = { id: number; afterStageId: string; stepId: string; title: string; kind: StageKind };

export type Pipeline = { mode: RunMode; stages: Stage[]; dropped: Dropped[] };

export const MODES: RunMode[] = ["auto", "manual"];
export const MODE_LABELS: Record<RunMode, string> = { auto: "Auto", manual: "Manual" };

// Fractions from 0 to 1. `stage` is null while no stage is running.
export type Progress = { stage: number | null; pipeline: number };

// The stage this device is running, and how far it is: only the device that runs a stage knows (§5.1).
export type LocalRun = { stageId: string; progress: number; imagesDiffer?: boolean; item?: ItemProgress };

// The pipeline as the Worker stores it, made ready to show. The first planned stage after the finished ones is
// the one whose turn it is: "ready" (but a carried manual stage, which is kept or dropped as soon as its turn comes). A
// stage running elsewhere shows no progress; one the Worker says was interrupted (its heartbeat stopped, or its run was
// given up when the project was left) counts as failed, and can run again.
export function toPipeline(mode: RunMode, stored: ApiPipeline, local: LocalRun | null = null): Pipeline {
  const stages = stored.stages.map((s, i) => {
    const stage = toStage(s, stored.stages.slice(0, i), fixesAfter(stored.stages, i));
    if (local?.stageId === s.id) {
      return { ...stage, status: "running" as const, progress: local.progress, runningHere: true, imagesDiffer: local.imagesDiffer ?? false, item: local.item };
    }
    if (s.interrupted) {
      // A released stage (its project was left mid-run) says so in its stored error.
      const error = s.status === "running" ? "Interrupted: the app was closed while this stage ran." : stage.error;
      return { ...stage, status: "failed" as const, interrupted: true, error };
    }
    return stage;
  });
  const next = firstNotDone(stages);
  if (next >= 0 && stages[next].status === "planned" && !stages[next].carried) stages[next] = { ...stages[next], status: "ready" };
  const dropped = stored.dropped.map((d) => {
    const info = stepInfo(d.step);
    return { id: d.id, afterStageId: d.afterStageId, stepId: d.step, title: info.title, kind: info.kind };
  });
  return { mode, stages, dropped };
}

// A stage's run time, in seconds, as its card, its details and the run report say it: the summed time of its runs
// (decided 2026-11-17, the Worker's `runMs`), so a stage failed yesterday and retried today doesn't show a day. A stage
// with no runs (a manual stage, Ingest) shows the time from its start to its end, as before. Null without one.
export function runSeconds(stage: Pick<ApiStage, "runMs" | "startedAt" | "finishedAt">, kind: StageKind): number | null {
  if (kind === "llm" || kind === "computed") return stage.runMs === null ? null : stage.runMs / 1000;
  return stage.startedAt && stage.finishedAt ? (Date.parse(stage.finishedAt) - Date.parse(stage.startedAt)) / 1000 : null;
}

// The manual stages right after stage `i`: a fix of that stage goes after them (the Worker puts it there), and one
// already among them isn't offered again (docs/overview.md §6).
function fixesAfter(stages: ApiStage[], i: number): ApiStage[] {
  const after = stages.slice(i + 1);
  const end = after.findIndex((s) => stepInfo(s.step).kind !== "manual");
  return end < 0 ? after : after.slice(0, end);
}

function toStage(stored: ApiStage, earlier: ApiStage[], following: ApiStage[]): Stage {
  const info = stepInfo(stored.step);
  // A carried manual stage looks planned until it is kept. (A stopped stage has left the pipeline: `StageStatus` in
  // `@score3ly/core`.)
  const status: StageStatus = stored.carried ? "planned" : stored.status;
  const seconds = info.kind === "ingest" ? undefined : (runSeconds(stored, info.kind) ?? undefined);
  const artifacts = stored.carried ? [] : info.artifacts(stored, earlier);
  return {
    id: stored.id,
    stepId: stored.step,
    step: stored.stepVersion === null ? stored.step : `${stored.step}@${stored.stepVersion}`,
    title: info.title,
    kind: info.kind,
    status,
    seconds,
    model: stored.modelConfig ? `${stored.modelConfig.name}${unusableMark(stored.modelConfig)}` : undefined,
    modelUnusable: Boolean(stored.modelConfig && (stored.modelConfig.deleted || stored.modelConfig.unsupported)),
    cost: stored.costUsd ?? undefined,
    note: stored.note ?? undefined,
    error: stored.error ?? undefined,
    progress: 0,
    runningHere: false,
    interrupted: false,
    imagesDiffer: false,
    artifacts,
    main: mainArtifactId(artifacts, info.main),
    config: Object.fromEntries(
      Object.entries(stored.config ?? {}).map(([key, value]) => [key, typeof value === "string" ? value : JSON.stringify(value)]),
    ),
    fixes: info.fixes
      .filter((step) => !following.some((s) => s.step === step))
      .map((step) => ({ step, title: stepInfo(step).title })),
    carried: stored.carried,
    // A manual stage, and a further review (with its Apply review); the recipe's stages can't (§5.5).
    droppable: isDroppable(stored),
    configurable: info.config !== undefined,
  };
}

// The main artifact's id: the one titled as its step names it, or, should a stage not have that one (a stage of an
// unknown step, or one that stored only part of its outputs), its first.
export function mainArtifactId(artifacts: Artifact[], main: string): string | null {
  return (artifacts.find((a) => a.title === main) ?? artifacts[0])?.id ?? null;
}

export function hasArtifacts(stage: Stage): boolean {
  return stage.status === "done" || stage.status === "wip";
}

export function runningStage(pipeline: Pipeline): Stage | null {
  return pipeline.stages.find((stage) => stage.status === "running") ?? null;
}

// Where a pipeline is: the index of its first stage that isn't done, or -1 when every stage is done. A carried stage
// counts as not done, even a finished one: it waits for its turn (docs/overview.md §5.5). For the Worker's stages
// (`ApiStage`) and the UI's alike (where a carried stage already shows as planned); the Worker's project list follows
// the same rule (`notDone` in apps/worker/src/pipelineRules.ts).
export function firstNotDone(stages: readonly { status: string; carried: boolean }[]): number {
  return stages.findIndex((stage) => stage.carried || stage.status !== "done");
}

// The stage where the pipeline is: the first one that isn't done, or else the last one. The panel scrolls to it.
export function currentStage(pipeline: Pipeline): Stage | null {
  return pipeline.stages[firstNotDone(pipeline.stages)] ?? pipeline.stages.at(-1) ?? null;
}

// Where the pipeline is, for the panel's head and the collapsed strip (docs/project-view.md, "Progress"): all done; a stage
// running, here (its progress known) or on another device; a stage that failed or was interrupted, which stopped the
// pipeline; or a stage waiting for the user (not started, or a manual stage in progress). null without stages.
export type PipelineState =
  | { kind: "done" }
  | { kind: "running"; stage: Stage; here: boolean }
  | { kind: "failed"; stage: Stage; interrupted: boolean }
  | { kind: "waiting"; stage: Stage };

export function pipelineState(pipeline: Pipeline): PipelineState | null {
  if (pipeline.stages.length === 0) return null;
  const stage = pipeline.stages[firstNotDone(pipeline.stages)];
  if (!stage) return { kind: "done" };
  if (stage.status === "running") return { kind: "running", stage, here: stage.runningHere };
  if (stage.status === "failed") return { kind: "failed", stage, interrupted: stage.interrupted };
  return { kind: "waiting", stage };
}

// The line under the pipeline's bar in the panel's head: "Analyze…" while it runs, "Layout failed" (or "interrupted"),
// "Layout (not started)" or "Fix layout (WIP)" while it waits for the user, "Done".
// Only what the label needs, so that the home's cards, which have no pipeline, name a state the same way (home.ts).
export type LabelState =
  | { kind: "done" }
  | { kind: "running"; stage: { title: string } }
  | { kind: "failed"; stage: { title: string }; interrupted: boolean }
  | { kind: "waiting"; stage: { title: string; status: string } };

export function stateLabel(state: LabelState): string {
  switch (state.kind) {
    case "done":
      return "Done";
    case "running":
      return `${state.stage.title}…`;
    case "failed":
      return `${state.stage.title} ${state.interrupted ? "interrupted" : "failed"}`;
    case "waiting":
      return `${state.stage.title} (${state.stage.status === "wip" ? "WIP" : "not started"})`;
  }
}

// Whether the pipeline can be started (or resumed) from where it is.
export function canRun(pipeline: Pipeline): boolean {
  const current = currentStage(pipeline);
  return current !== null && (current.status === "ready" || current.status === "failed");
}

// What the artifact view shows when the user hasn't picked anything: the latest stage's main artifact.
export function defaultArtifactId(pipeline: Pipeline): string | null {
  const stage = pipeline.stages.filter(hasArtifacts).at(-1);
  return stage?.main ?? null;
}

export function findArtifact(pipeline: Pipeline, artifactId: string): { stage: Stage; artifact: Artifact } | null {
  for (const stage of pipeline.stages) {
    if (!hasArtifacts(stage)) continue;
    const artifact = stage.artifacts.find((a) => a.id === artifactId);
    if (artifact) return { stage, artifact };
  }
  return null;
}

export function findStage(pipeline: Pipeline, stageId: string): Stage | null {
  return pipeline.stages.find((stage) => stage.id === stageId) ?? null;
}

// The running stage counts with its own progress. The total is a best guess: manual stages and extra review
// rounds add stages, so a change only moves the indicator a little (docs/project-view.md).
export function progressOf(pipeline: Pipeline): Progress {
  const { stages } = pipeline;
  if (stages.length === 0) return { stage: null, pipeline: 0 };
  const done = stages.filter((stage) => stage.status === "done").length;
  const running = runningStage(pipeline);
  return { stage: running?.progress ?? null, pipeline: (done + (running?.progress ?? 0)) / stages.length };
}

// Whether the stage a run was given is done in the pipeline read after the run. Found by its position, not its id: a
// stage whose stage key finds a finished stage is reused, and the pipeline then points to that one, another id
// (docs/overview.md §5.2; docs/database.md, "a reused stage keeps its own mark"). Nothing before it can change meanwhile.
export function ranToDone(before: readonly { id: string }[], stageId: string, after: readonly { status: string }[]): boolean {
  const position = before.findIndex((stage) => stage.id === stageId);
  return position >= 0 && after[position]?.status === "done";
}

// The confirmation before a re-run (docs/overview.md §5.5, "Confirmation before a re-run"): a change asks first when it
// replaces stages that have already run (done, failed, WIP or running). On the pipeline as the panel shows it, where a
// carried manual stage looks planned: it hasn't run in this pipeline yet, and is kept or dropped at its turn either way.
type RerunStage = Pick<Stage, "id" | "status" | "kind">;

// The changes made from a stage's menu that can replace later stages.
export type RerunChange = "config" | "addFix" | "addReview" | "addHumanReview" | "edit" | "drop";

// Whether a change at this stage replaces stages that have already run: the stage itself, or one after it.
export function replacesWork(stages: readonly RerunStage[], stageId: string): boolean {
  const i = stages.findIndex((stage) => stage.id === stageId);
  return stages.slice(i).some((stage) => stage.status !== "planned" && stage.status !== "ready");
}

// Whether a change right after this stage replaces stages that have already run.
export function replacesLater(stages: readonly RerunStage[], stageId: string): boolean {
  const i = stages.findIndex((stage) => stage.id === stageId);
  return i >= 0 && i + 1 < stages.length && replacesWork(stages, stages[i + 1].id);
}

// Whether adding a fix after this stage replaces stages that have already run: the fix goes after the manual
// stages that already follow it, which stay (docs/overview.md §6).
export function fixReplaces(stages: readonly RerunStage[], stageId: string): boolean {
  let j = stages.findIndex((stage) => stage.id === stageId) + 1;
  if (j <= 0) return false;
  while (j < stages.length && stages[j].kind === "manual") j++;
  return j < stages.length && replacesWork(stages, stages[j].id);
}

// Whether a change from this stage's menu asks first: a new config replaces the stage and what follows it; a fix, a
// review or a human review added after it, or the stage edited (a new stage in its place, whose later stages follow it),
// replaces what follows; dropping always asks, since the stage's own work is lost.
export function asksFirst(stages: readonly RerunStage[], change: RerunChange, stageId: string): boolean {
  switch (change) {
    case "config":
      return replacesWork(stages, stageId);
    case "addFix":
      return fixReplaces(stages, stageId);
    case "addReview":
    case "addHumanReview":
    case "edit":
      return replacesLater(stages, stageId);
    case "drop":
      return true;
  }
}

// How a model config that can't be used is marked after its name (docs/llm.md): deleted, or no longer supported.
export function unusableMark(config: { deleted: boolean; unsupported: boolean }): string {
  return config.deleted ? " (deleted)" : config.unsupported ? " (no longer supported)" : "";
}
