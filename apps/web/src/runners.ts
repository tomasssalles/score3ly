// The steps that can run in the browser, by step id (docs/overview.md §5.1). Ingest never runs.

import { runAnalyze } from "./runAnalyze";
import { runBuildMei } from "./runBuildMei";
import { runApplyReview } from "./runApplyReview";
import { runEngrave } from "./runEngrave";
import { runExtract } from "./runExtract";
import { runLayout } from "./runLayout";
import { runLayout2 } from "./runLayout2";
import { runsFirstLayout } from "./layout2";
import { runRasterize } from "./runRasterize";
import { runReview } from "./runReview";
import { runSkewAnalysis } from "./runSkewAnalysis";
import type { StageRun } from "./stageRunner";

export const RUNNERS: Record<string, (run: StageRun) => Promise<void>> = {
  rasterize: runRasterize,
  skew_analysis: runSkewAnalysis,
  // The two-phase design (layout@2, version 4) for new stages and re-runs; the first design's code (versions 1 to 3)
  // for a stage started under it, so that an old project's failed or interrupted layout resumes as it began.
  layout: (run) => (runsFirstLayout(run.stage.stepVersion) ? runLayout(run) : runLayout2(run)),
  analyze: runAnalyze,
  extract: runExtract,
  review: runReview,
  apply_review: runApplyReview,
  build_mei: runBuildMei,
  engrave: runEngrave,
};
