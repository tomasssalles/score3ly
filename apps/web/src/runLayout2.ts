// Runs `layout@2` (docs/stages/layout.md; layout2.ts), per page:
// - Phase 1, the staves: code finds them on the page as rasterized (in the worker, layout2Detect.ts) and draws them as
//   numbered bands on the straightened page; the model judges them, gives the missing ones and groups them into systems;
//   code acts on that, up to LAYOUT2_ROUNDS rounds. A staff without five lines fails the stage.
// - Phase 2, per system of the model's grouping, top to bottom: code cuts its strip and proposes its box and bar lines;
//   the model judges them, and code moves its positions onto the printed strokes, up to LAYOUT2_ROUNDS rounds.
// Every round is a fresh call (the instructions, the latest drawing, the history in text), at the place `p<n>` (phase 1)
// or `p<n>/s<k>` (phase 2) and its round. A page or system the model still isn't satisfied with after the last round is
// flagged for a person, with its note. Per page, `layout` in the first design's format and `layout_staves`, phase 1's
// result; per system, `layout_system`, phase 2's (layout2.ts, "What is stored"). Each names the page image and the lines
// it was made from.

import { deskewAngle, type Rgb, type SizeLimit } from "@score3ly/imaging";
import {
  applyStavesAnswer,
  drawnLayout,
  type FoundStaff,
  LAYOUT2_VERSION,
  layout2StageKey,
  notFiveLinesError,
  onPage,
  pageNote,
  type PageStaves,
  proposedState,
  type RejectedStaff,
  severelySkewed,
  type Staff,
  stavesAsJudged,
  stavesToDraw,
  storedStaves,
  type SystemDetail,
  type SystemState,
} from "./layout2";
import { bandColorName, bandRgb, hexOf, layout2ConfigOf, STAVES_OUTPUT, SYSTEM_OUTPUT } from "./layoutConfig";
import type { PageLines } from "./fixSkew";
import {
  checkStavesAnswer,
  checkSystemAnswer,
  LAYOUT2_MAX_OUTPUT_TOKENS,
  LAYOUT2_PROMPT_VERSION,
  LAYOUT2_ROUNDS,
  STAVES_SCHEMA,
  stavesSystem,
  stavesText,
  systemLayoutSystem,
  SYSTEM_SCHEMA,
  systemText,
  type StavesRound,
  type SystemRound,
} from "@score3ly/prompts";
import { fetchJsonContent, putJson, type ModelConfig } from "./api";
import { modelKeyOf, pageOfItem, systemItem, type LayoutSystem } from "@score3ly/core";
import { layoutNote, type PageLayout } from "./layout";
import { ask, requestImage, llmStart, type PlannedRequest } from "./llm";
import { imageLimit } from "./requestLimits";
import { pageImage, pngSize, stavesDrawing, systemDrawing } from "./pageImages";
import { LayoutSession } from "./layoutImages";
import { imageVersions, stavesDrawingRecipe, straightRecipe, systemDrawingRecipe, type PageRecipe, type StraightRecipe } from "./recipes";
import { CannotStart, contentsOf, runPlan, type StageRun } from "./stageRunner";
import { latestProducer, pageCountBefore } from "./stageInputs";

export async function runLayout2(run: StageRun): Promise<void> {
  const { stage, pipeline } = run;
  const earlier = pipeline.stages.slice(0, pipeline.stages.findIndex((s) => s.id === stage.id));
  const rasterize = latestProducer(earlier, "page_image");
  if (!rasterize || rasterize.status !== "done") throw new CannotStart("there are no page images: Rasterize hasn't run.");
  // The lines that say how to straighten the pages: the latest before it count.
  const lines = latestProducer(earlier, "lines");
  if (lines && lines.status !== "done") throw new CannotStart("the skew analysis hasn't run.");
  const linesByItem = new Map((lines?.outputs ?? []).filter((o) => o.contentSha256).map((o) => [o.item, o]));
  const pages = rasterize.outputs
    .filter((o) => o.type === "page_image" && o.recipe && o.recipeKey)
    .map((o) => ({ output: o, page: pageOfItem(o.item) ?? 0, recipe: o.recipe as PageRecipe, lines: linesByItem.get(o.item) ?? null }))
    .sort((a, b) => a.page - b.page);

  const { config, stageConfig, start } = await llmStart(stage, layout2ConfigOf);
  const preset = layout2ConfigOf(stage.config).bandColor;
  const color = bandRgb(preset);
  const colorName = bandColorName(preset);
  // What the phases' outputs store: the colour drawn, which the artifacts' drawings are made again with.
  const bandColor = hexOf(color);
  const limit = imageLimit(config);
  const imageRecipe = { limit, ...imageVersions("scale", "crop", "deskew", "rotate", "layoutDrawing", "layoutDetection") };
  const stageKey = await layout2StageKey({
    config: stageConfig,
    promptVersion: LAYOUT2_PROMPT_VERSION,
    model: modelKeyOf(config),
    imageRecipe,
    pages: pages.map((p) => ({ pageImageKey: p.output.recipeKey!, linesSha256: p.lines?.contentSha256 ?? null })),
  });

  const made = new Map<string, PageLayout>();
  await runPlan(run, {
    stepVersion: LAYOUT2_VERSION,
    ...start,
    stageKey,
    pageCount: pageCountBefore(pipeline.stages, stage.id),
    inputIds: pages.flatMap((p) => [p.output.id, ...(p.lines ? [p.lines.id] : [])]),
    note: async (outputs) => {
      const layouts = await contentsOf(outputs, "layout", made);
      const systems = layouts.reduce((sum, l) => sum + l.systems.length, 0);
      return layoutNote(systems, pages.length, layouts.filter((l) => l.flagged).length, layouts.filter((l) => l.severelySkewed).length);
    },
    items: pages.map(({ output, page, recipe, lines: pageLines }, index) => ({
      item: output.item,
      type: "layout",
      make: async () => {
        // Straightened by the page's lines (§8.4), as the first design does; the decision needs the page's width.
        const skew = pageLines ? ((await fetchJsonContent(pageLines.contentSha256!)) as PageLines & { atLimit?: boolean }) : null;
        const angle = skew && skew.lines.length > 0 ? deskewAngle(skew.lines, (await pngSize(await pageImage(recipe))).width) : null;
        const progress = (fraction: number) => run.progress((index + fraction) / pages.length);
        const result = await layoutPage(run, { page, item: output.item, recipe, angle, skew, config, limit, color, colorName, bandColor, progress });
        made.set(output.item, result.layout);
        const inputIds = [output.id, ...(pageLines ? [pageLines.id] : [])];
        const also = [
          { item: output.item, type: STAVES_OUTPUT, contentSha256: await putJson(result.staves.content), inputIds, callId: result.staves.callId },
          ...(await Promise.all(
            result.systems.map(async (s, k) => ({ item: systemItem(page, k + 1), type: SYSTEM_OUTPUT, contentSha256: await putJson(s.detail), inputIds, callId: s.callId })),
          )),
        ];
        return { contentSha256: await putJson(result.layout), inputIds, callId: result.callId, also };
      },
    })),
  });
}

type PageJob = {
  page: number;
  item: string;
  recipe: PageRecipe;
  angle: number | null;
  skew: (PageLines & { atLimit?: boolean }) | null; // the page's lines, null without a skew analysis
  config: ModelConfig;
  limit: SizeLimit;
  color: Rgb;
  colorName: string; // the colour's name in the prompts
  bandColor: string; // "#rrggbb"
  progress: (fraction: number) => void;
};

// What a page's phases share: the run, the page's job, its session in the worker, its straightened page's recipe.
type PageContext = { run: StageRun; job: PageJob; session: LayoutSession; straight: StraightRecipe };

// Phase 1's share of a page's progress; the systems share the rest.
const STAVES_SHARE = 0.2;

// A page's three kinds of output, each with the call it ends with (the page's: its last).
type PageResult = {
  layout: PageLayout;
  staves: { content: PageStaves; callId: string };
  systems: { detail: SystemDetail; callId: string }[];
  callId: string;
};

async function layoutPage(run: StageRun, job: PageJob): Promise<PageResult> {
  const { recipe, angle } = job;
  const session = new LayoutSession(recipe, angle);
  const context: PageContext = { run, job, session, straight: straightRecipe(recipe, angle) };
  try {
    // Phase 1.
    const detected = await session.staves();
    const phase1 = await stavesPhase(context, detected.staves, detected.music);
    job.progress(STAVES_SHARE);

    // Phase 2, per system, top to bottom: each strip runs from the system above's lowest staff to the system below's
    // highest.
    const { staves, systems } = phase1;
    const layouts: LayoutSystem[] = [];
    const details: { detail: SystemDetail; callId: string }[] = [];
    let callId = phase1.callId;
    let calls = phase1.rounds;
    for (const [k, members] of systems.entries()) {
      const above = k > 0 ? staves[systems[k - 1][systems[k - 1].length - 1]] : null;
      const below = k + 1 < systems.length ? staves[systems[k + 1][0]] : null;
      const done = await systemPhase(context, k + 1, members.map((i) => staves[i]), above, below);
      layouts.push(done.layout);
      details.push({ detail: done.detail, callId: done.callId });
      callId = done.callId;
      calls += done.detail.rounds;
      job.progress(STAVES_SHARE + ((1 - STAVES_SHARE) * (k + 1)) / systems.length);
    }

    const systemDetails = details.map((d) => d.detail);
    return {
      layout: {
        angle,
        severelySkewed: severelySkewed(staves, job.skew, phase1.severelySkewed),
        systems: layouts,
        flagged: phase1.flagged || systemDetails.some((d) => d.flagged),
        note: pageNote(phase1.flagged ? phase1.note : null, systemDetails.map((d, i) => ({ number: i + 1, note: d.note, flagged: d.flagged }))),
        rounds: calls,
      },
      staves: {
        content: {
          angle,
          limit: job.limit,
          bandColor: job.bandColor,
          staves: storedStaves(staves, systems),
          rounds: phase1.rounds,
          flagged: phase1.flagged,
          note: phase1.note,
          modelSeverelySkewed: phase1.severelySkewed,
          drawn: phase1.drawn,
          music: detected.music,
        },
        callId: phase1.callId,
      },
      systems: details,
      callId,
    };
  } finally {
    await session.close();
  }
}

// Phase 1: the rounds on the staves, from those code found. Ends with the staves top to bottom and the model's systems
// (lists of the staves' indexes), the last drawing, and whether the model was satisfied.
async function stavesPhase({ run, job, session, straight }: PageContext, found: FoundStaff[], music: { from: number; to: number } | null) {
  const { page, item, config, limit, color } = job;
  let staves: Staff[] = found.map((s) => ({ ...s, confirmed: true, lines: 5 }));
  let systems: number[][] = [];
  const history: StavesRound[] = [];
  let round = 0;
  let satisfied = false;
  let note = "";
  let skewed = false; // the model's view, from its last answer
  let callId = "";
  let drawn = stavesToDraw(staves);
  let rejected: RejectedStaff[] = []; // the staves the model judged off, for the searches (layout2.ts)
  while (round < LAYOUT2_ROUNDS) {
    round++;
    const bands = (drawn = stavesToDraw(staves));
    const request: PlannedRequest = {
      system: stavesSystem(job.colorName),
      messages: [
        {
          role: "user",
          content: [
            await requestImage(stavesDrawingRecipe(straight, bands, music, limit, color), stavesDrawing),
            { type: "text", text: stavesText(round, bands, history) },
          ],
        },
      ],
      maxOutputTokens: LAYOUT2_MAX_OUTPUT_TOKENS,
      jsonSchema: STAVES_SCHEMA,
    };
    const { answer, checked } = await ask(run, request, `Page ${page}, the staves`, {
      config,
      place: { item, round },
      check: (json) => checkStavesAnswer(json, bands),
    });
    callId = answer.callId;
    note = checked.note;
    skewed = checked.severelySkewed;
    if (checked.notFiveLines.length > 0) throw new Error(notFiveLinesError(page, checked));
    if (checked.satisfied) {
      ({ staves, systems } = stavesAsJudged(staves, checked));
      satisfied = true;
      break;
    }
    const applied = await applyStavesAnswer(staves, checked, (seeds, exclude) => session.staffNear(seeds, exclude), rejected);
    history.push({ answer: checked, actions: applied.actions });
    rejected = applied.rejected;
    staves = applied.staves;
    systems = applied.systems;
  }
  return { staves, systems, drawn, rounds: round, flagged: !satisfied, note, severelySkewed: skewed, callId };
}

// Phase 2: the rounds on one system (`number`: its number on the page, from 1), from code's proposal. Ends with its
// layout on the straightened page, and what the artifacts and the flag need.
async function systemPhase(
  { run, job, session, straight }: PageContext,
  number: number,
  members: Staff[],
  above: Staff | null,
  below: Staff | null,
): Promise<{ layout: LayoutSystem; detail: SystemDetail; callId: string }> {
  const { page, config, limit, color } = job;
  const prepared = await session.system(number, members, above, below);
  const place = { above: above !== null, below: below !== null };
  const item = systemItem(page, number);
  let state: SystemState = proposedState(prepared.proposal);
  const history: SystemRound[] = [];
  let round = 0;
  let satisfied = false;
  let note = "";
  let callId = "";
  let drawn = drawnLayout(state);
  while (round < LAYOUT2_ROUNDS) {
    round++;
    const layout = (drawn = drawnLayout(state));
    const request: PlannedRequest = {
      system: systemLayoutSystem(job.colorName),
      messages: [
        {
          role: "user",
          content: [
            await requestImage(systemDrawingRecipe(straight, prepared.stripBox, layout, limit, color), systemDrawing),
            { type: "text", text: systemText(round, place, layout, history) },
          ],
        },
      ],
      maxOutputTokens: LAYOUT2_MAX_OUTPUT_TOKENS,
      jsonSchema: SYSTEM_SCHEMA,
    };
    const { answer, checked } = await ask(run, request, `Page ${page}, system ${number}`, {
      config,
      place: { item, round },
      check: (json) => checkSystemAnswer(json, layout),
    });
    callId = answer.callId;
    note = checked.note;
    if (checked.satisfied) {
      satisfied = true;
      break;
    }
    const applied = await session.apply(number, prepared.staffSpace, state, checked);
    history.push({ answer: checked, actions: applied.actions });
    state = applied.state;
  }
  // Satisfied: the layout it judged; else its last answer as code applied it.
  const final = satisfied ? drawn : drawnLayout(state);
  return {
    layout: onPage(final, prepared.strip),
    detail: {
      angle: job.angle,
      limit,
      bandColor: job.bandColor,
      strip: { top: prepared.stripBox.top, bottom: prepared.stripBox.bottom },
      drawn,
      rounds: round,
      flagged: !satisfied,
      note,
    },
    callId,
  };
}
