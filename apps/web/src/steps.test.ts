import { test } from "node:test";
import assert from "node:assert/strict";
import { STEP_KINDS, type StepId } from "@score3ly/core";
import { STEPS } from "./steps.ts";
import type { ApiOutput, ApiStage } from "./api.ts";
import { defaultArtifactId, toPipeline } from "./pipeline.ts";
import { pageRecipe, pdfRecipe } from "./recipes.ts";

// The kinds are declared once, in core (`STEP_KINDS`, which the Worker reads too: it gives LLM stages their model config
// and adds, carries and drops manual stages by them); the web's steps are those steps, with those kinds.
test("the web's steps are core's, with their kinds", () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(STEPS).map(([id, info]) => [id, info.kind])),
    STEP_KINDS,
  );
});

const NO_MODELS = { modelConfigs: [], laterLlmStages: 0 };

test("rasterize's config is checked against the PDF's page count before it is saved", () => {
  const { check } = STEPS.rasterize.config!;
  assert.equal(check({ pages: "1-3", dpi: 300 }, { pageCount: 3, ...NO_MODELS }), null);
  assert.equal(check({ pages: "2, 5", dpi: 300 }, { pageCount: 3, ...NO_MODELS }), "The PDF has 3 pages: there is no page 5.");
  // Unknown page count: only the config itself is checked.
  assert.equal(check({ pages: "5", dpi: 300 }, { pageCount: null, ...NO_MODELS }), null);
  assert.notEqual(check({ pages: "5", dpi: 10 }, { pageCount: null, ...NO_MODELS }), null);
});

test("every LLM stage's config has its model config: read from the stored config, checked against the configs", () => {
  for (const [id, info] of Object.entries(STEPS)) {
    if (info.kind === "llm") assert.equal(info.config?.fields.find((f) => f.kind === "modelConfig")?.key, "modelConfigId", id);
  }
  const { read, check } = STEPS.analyze.config!;
  assert.deepEqual(read({ modelConfigId: "opus" }), { modelConfigId: "opus" });
  assert.deepEqual(read(null), { modelConfigId: "" });
  const context = {
    pageCount: null,
    modelConfigs: [
      { id: "opus", name: "Opus", deleted: false, unsupported: false },
      { id: "old", name: "Old", deleted: true, unsupported: false },
      { id: "gone", name: "Gone", deleted: false, unsupported: true },
    ],
    laterLlmStages: 2,
  };
  assert.equal(check({ modelConfigId: "opus" }, context), null);
  assert.equal(check({ modelConfigId: "" }, context), "Pick a model config.");
  assert.equal(check({ modelConfigId: "old" }, context), '"Old" was deleted: pick another model config.');
  assert.equal(check({ modelConfigId: "gone" }, context), 'The app no longer supports "Gone": pick another model config.');
});

test("Fix MEI is offered only by Build MEI, the stage that creates the MEI", () => {
  for (const [id, info] of Object.entries(STEPS)) assert.equal(info.fixes.includes("fix_mei"), id === "build_mei", id);
});

// Code review, D13: the PDF's recipe is read back for the artifact (its MEI and its page size), not rebuilt from the
// stage's config; a recipe stored before it held the page options reads the same.
test("engrave's artifact: the PDF of its stored recipe", () => {
  const stage = (recipe: unknown) =>
    ({ id: "s9", step: "engrave", status: "done", config: { pageSize: "a4" }, outputs: [{ id: "o1", item: "", type: "pdf", contentSha256: null, recipe }] }) as unknown as ApiStage;
  const mei = "ab".repeat(32);
  const engraving = (recipe: unknown) => STEPS.engrave.artifacts(stage(recipe), [])[0]?.engraving;
  assert.deepEqual(engraving(pdfRecipe(mei, { pageSize: "letter" })), { view: "pdf", meiSha256: mei, config: { pageSize: "letter" } });
  assert.deepEqual(engraving({ mei, config: { pageSize: "letter" }, verovio: "4.0.0", rendering: 1, pdf: 1 }), { view: "pdf", meiSha256: mei, config: { pageSize: "letter" } });
  assert.equal(engraving({ config: { pageSize: "a4" } }), undefined);
});

// `layout`'s artifacts: layout@2's stages (version 4 on) show the model's last drawings before the layout, "Staves"
// (its `layout_staves` outputs) and "Systems" (its `layout_system` outputs), in the score's order; the first design's
// only the layout, which names its pages with their stored layouts.
test("layout's artifacts: Staves and Systems before Layout from layout@2 on", () => {
  const recipes = [1, 2].map((p) => pageRecipe("ab".repeat(32), p, 300, "5.0.0"));
  const rasterize = {
    id: "s2",
    step: "rasterize",
    status: "done",
    config: {},
    outputs: recipes.map((recipe, i) => ({ id: `o${i}`, item: `p${i + 1}`, type: "page_image", contentSha256: null, recipe })),
  };
  const out = (item: string, type: string, c: string) => ({ id: `${type}-${item}`, item, type, contentSha256: c.repeat(64), recipe: null });
  const layout = (stepVersion: number) =>
    ({
      id: "s5",
      step: "layout",
      stepVersion,
      status: "done",
      config: {},
      // Not in order, as the Worker may list them.
      outputs: [
        out("p2", "layout", "a2"),
        out("p1", "layout", "a1"),
        out("p2/s1", "layout_system", "c3"),
        out("p1/s2", "layout_system", "c2"),
        out("p1/s1", "layout_system", "c1"),
        out("p2", "layout_staves", "b2"),
        out("p1", "layout_staves", "b1"),
      ],
    }) as unknown as ApiStage;
  const artifacts = (version: number) => STEPS.layout.artifacts(layout(version), [rasterize as unknown as ApiStage]);
  assert.deepEqual(
    artifacts(4).map((a) => [a.id, a.title, a.count, a.layoutDrawings?.view]),
    [
      ["s5.staves", "Staves", 2, "staves"],
      ["s5.systems", "Systems", 3, "systems"],
      ["s5.layout", "Layout", 2, undefined],
    ],
  );
  const [staves, systems, pages] = artifacts(4);
  assert.deepEqual(staves.layoutDrawings!.items, [
    { page: 1, recipe: recipes[0], sha256: "b1".repeat(64) },
    { page: 2, recipe: recipes[1], sha256: "b2".repeat(64) },
  ]);
  assert.deepEqual(
    systems.layoutDrawings!.items.map((i) => [i.page, i.sha256]),
    [
      [1, "c1".repeat(64)],
      [1, "c2".repeat(64)],
      [2, "c3".repeat(64)],
    ],
  );
  assert.deepEqual(pages.pages, [
    { page: 1, recipe: recipes[0], layoutSha256: "a1".repeat(64) },
    { page: 2, recipe: recipes[1], layoutSha256: "a2".repeat(64) },
  ]);
  assert.deepEqual(artifacts(3).map((a) => a.title), ["Layout"]);
  assert.deepEqual(artifacts(1).map((a) => a.title), ["Layout"]);
});

// Every step names its main artifact (decided 2026-12-06, docs/project-view.md, "The artifact view"), the one opened
// by itself; never "the first". A pipeline with a stage of every step, each with the outputs its artifacts are made of:
// each stage's artifacts have distinct titles, exactly one of them its step's main, and that is the stage's `main`.
test("every step names its main artifact: exactly one of a representative stage's artifacts", () => {
  const sha = (c: string) => c.repeat(64);
  const out = (item: string, type: string, fields: Partial<ApiOutput> = {}): ApiOutput =>
    ({ id: `${type}-${item}`, item, type, contentSha256: sha("c"), recipeKey: null, recipe: null, ...fields }) as ApiOutput;
  let n = 0;
  const stage = (step: StepId, outputs: ApiOutput[], fields: Partial<ApiStage> = {}): ApiStage =>
    ({ id: `s${++n}`, step, stepVersion: 1, status: "done", config: {}, pageCount: null, error: null, note: null, startedAt: null, heartbeatAt: null, finishedAt: null, interrupted: false, runMs: null, modelConfig: null, costUsd: null, carried: false, inRecipe: true, outputs, ...fields }) as ApiStage;
  const system = out("p1/s1", "extraction");
  const stages = [
    stage("ingest", [out("", "pdf")]),
    stage("rasterize", [out("p1", "page_image", { contentSha256: null, recipe: pageRecipe(sha("a"), 1, 300, "5.0.0") })]),
    stage("skew_analysis", [out("p1", "skew")]),
    stage("fix_skew", [out("p1", "lines")]),
    stage("layout", [out("p1", "layout")], { stepVersion: 1 }),
    stage("layout", [out("p1", "layout")], { stepVersion: 4 }),
    stage("fix_layout", [out("p1", "layout")]),
    stage("analyze", [out("", "metadata"), out("", "pieces"), out("", "observations")]),
    stage("fix_metadata", [out("", "metadata")]),
    stage("fix_observations", [out("", "observations")]),
    stage("extract", [system, out("", "score_checks")]),
    stage("review", [out("p1/s1", "review")]),
    stage("apply_review", [system, out("p1/s1", "apply_review")]),
    stage("human_review", [out("", "human_review")]),
    stage("build_mei", [out("", "mei")]),
    stage("fix_mei", [out("", "mei")]),
    stage("engrave", [out("", "pdf", { contentSha256: null, recipe: pdfRecipe(sha("d"), { pageSize: "a4" }) })]),
  ];
  assert.deepEqual(new Set(stages.map((s) => s.step)), new Set(Object.keys(STEPS)), "a stage of every step");
  const pipeline = toPipeline("manual", { dropped: [], stages });
  for (const s of pipeline.stages) {
    const titles = s.artifacts.map((a) => a.title);
    assert.equal(new Set(titles).size, titles.length, s.step);
    const mains = s.artifacts.filter((a) => a.title === STEPS[s.stepId as StepId].main);
    assert.equal(mains.length, 1, `${s.step}: ${titles.join(", ")}`);
    assert.equal(s.main, mains[0].id, s.step);
  }
  const byStep = (step: string) => pipeline.stages.filter((s) => s.step === step).map((s) => s.artifacts.find((a) => a.id === s.main)?.title);
  assert.deepEqual(byStep("layout@4"), ["Layout"]);
  assert.deepEqual(byStep("analyze@1"), ["Metadata"]);
  // Opened by itself while nothing is picked: the latest stage's main artifact, here Engrave's PDF.
  assert.equal(defaultArtifactId(pipeline), `${stages.at(-1)!.id}.pdf`);
  const upTo = (step: string, version = 1) => toPipeline("manual", { dropped: [], stages: stages.slice(0, stages.findIndex((s) => s.step === step && s.stepVersion === version) + 1) });
  assert.equal(defaultArtifactId(upTo("layout", 4)), "s6.layout");
  assert.equal(defaultArtifactId(upTo("analyze")), "s8.metadata");
});
