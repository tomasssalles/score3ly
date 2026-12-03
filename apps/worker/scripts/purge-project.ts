// Removes one project completely (docs/database.md, "Maintenance scripts"; the owner, 2026-12-03): every row it made,
// with no trace left, unlike the app's deletion, which keeps the costs and whatever another project still uses. For a
// project that shares nothing with any other (e.g. one imported to test the import, so that it can be imported again
// as if for the first time): it refuses where another project uses something of it. Its project row, pipeline, the
// stages created in it with their outputs, inputs, saves and LLM calls (their costs too), its import's records (a call
// the import brought back to life marked deleted again, a model config it created that nothing uses any more removed),
// and its PDF's fingerprints where no other project has that PDF. The objects in R2 (the PDF, the content) are then
// named by no row, and "Free up storage" (the settings) collects them once they are an hour old.
//
// In chunks, until done or until D1's daily limit of rows written refuses (or `--budget`'s rows written are spent);
// idempotent: run it again on another day until it says the project is gone. The project row goes last, so it stays
// findable until then.
//
//   npm run d1:purge-project -w apps/worker -- --project <id or name> --remote [--yes] [--budget <rows written>]
//   npm run d1:purge-project -w apps/worker -- --project <id or name> --local [--persist-to <folder>] [--yes] [--budget <rows written>]

import { createInterface } from "node:readline/promises";
import { budgetNote, count, inChunks, main, parse, plural, sql, stoppedBy, type Target } from "./d1Maintenance.ts";

const USAGE = "Usage: purge-project.ts --project <id or name> --remote|--local [--persist-to <folder>] [--yes] [--budget <rows written>]";

type Project = { id: string; name: string; pdf_sha256: string; deleted_at: string | null };

const quote = (text: string) => `'${text.replaceAll("'", "''")}'`;

main(async () => {
  const { target, budget, values } = parse(USAGE, { project: { type: "string" }, yes: { type: "boolean" } });
  const given = values.project as string | undefined;
  if (!given) throw new Error(`Say which project: --project <its id or its name>.\n${USAGE}`);
  const found = sql<Project>(target, `SELECT id, name, pdf_sha256, deleted_at FROM projects WHERE id = ${quote(given)} OR name = ${quote(given)} COLLATE NOCASE ORDER BY created_at`)[0].results;
  if (found.length === 0) {
    console.log(`No project has the id or name "${given}": nothing to do (already gone?).`);
    return;
  }
  if (found.length > 1) {
    const list = found.map((p) => `  ${p.id}  ${p.name}${p.deleted_at ? ` (deleted ${p.deleted_at})` : ""}`).join("\n");
    throw new Error(`Several projects are called "${given}": say which by its id.\n${list}`);
  }
  const project = found[0];
  const P = quote(project.id);
  const STAGES = `SELECT id FROM stages WHERE created_in = ${P}`;
  const OUTPUTS = `SELECT o.id FROM stages s JOIN outputs o ON o.stage_id = s.id WHERE s.created_in = ${P}`;
  const CALLS = `SELECT c.id FROM stages s JOIN llm_calls c ON c.stage_id = s.id WHERE s.created_in = ${P}`;

  // What another project uses of it: then it isn't removed, since that project would lose it.
  const shared = sharedWith(target, P, STAGES, OUTPUTS, CALLS);
  if (shared.length > 0) {
    throw new Error(`"${project.name}" shares rows with other projects, so it can't be removed without a trace:\n${shared.map((s) => `  ${s}`).join("\n")}\nDelete it in the app instead.`);
  }

  const rows = {
    stages: count(target, `SELECT COUNT(*) FROM (${STAGES})`),
    outputs: count(target, `SELECT COUNT(*) FROM (${OUTPUTS})`),
    links: count(target, `SELECT COUNT(*) FROM stages s JOIN outputs o ON o.stage_id = s.id JOIN output_inputs oi ON oi.output_id = o.id WHERE s.created_in = ${P}`),
    calls: count(target, `SELECT COUNT(*) FROM (${CALLS})`),
  };
  console.log(`"${project.name}" (${project.id}${project.deleted_at ? `, deleted ${project.deleted_at}` : ""}):`);
  console.log(`  ${plural(rows.stages, "stage")}, ${plural(rows.outputs, "output")}, ${plural(rows.links, "output input")}, ${plural(rows.calls, "LLM call")}, and what belongs to them.`);
  if (!values.yes) {
    const where = target.remote ? "the deployed database" : "the local database";
    const readline = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await readline.question(`Remove all of it from ${where}, for good? Type "yes": `);
    readline.close();
    if (answer.trim().toLowerCase() !== "yes") {
      console.log("Nothing removed.");
      return;
    }
  }

  // In an order that never leaves a row naming one already gone (D1 enforces foreign keys, and a chunk is checked on
  // its own): links first, then the rows they named.
  const steps: [string, string, string, ("DELETE" | `SET ${string}`)?][] = [
    ["output inputs", "output_inputs", `SELECT oi.rowid FROM stages s JOIN outputs o ON o.stage_id = s.id JOIN output_inputs oi ON oi.output_id = o.id WHERE s.created_in = ${P}`],
    ["stage inputs", "stage_inputs", `SELECT si.rowid FROM stages s JOIN stage_inputs si ON si.stage_id = s.id WHERE s.created_in = ${P}`],
    ["manual saves", "manual_saves", `SELECT m.rowid FROM stages s JOIN manual_saves m ON m.stage_id = s.id WHERE s.created_in = ${P}`],
    ["cards of dropped stages", "dropped_stages", `SELECT rowid FROM dropped_stages WHERE project_id = ${P}`],
    ["pipeline entries", "pipeline_entries", `SELECT rowid FROM pipeline_entries WHERE project_id = ${P}`],
    ["outputs' parents", "outputs", `SELECT o.rowid FROM stages s JOIN outputs o ON o.stage_id = s.id WHERE s.created_in = ${P} AND o.parent_output_id IS NOT NULL`, "SET parent_output_id = NULL"],
    ["outputs", "outputs", `SELECT o.rowid FROM stages s JOIN outputs o ON o.stage_id = s.id WHERE s.created_in = ${P}`],
    ["calls served from others", "llm_calls", `SELECT c.rowid FROM stages s JOIN llm_calls c ON c.stage_id = s.id WHERE s.created_in = ${P} AND c.served_from IS NOT NULL`, "SET served_from = NULL"],
    ["LLM calls", "llm_calls", `SELECT c.rowid FROM stages s JOIN llm_calls c ON c.stage_id = s.id WHERE s.created_in = ${P}`],
    // A call the import brought back to life (it was another, deleted project's) is marked deleted again, as it was.
    [
      "calls its import brought back to life",
      "llm_calls",
      `SELECT c.rowid FROM import_ids i JOIN llm_calls c ON c.id = i.new_id WHERE i.project_id = ${P} AND i.kind = 'call' AND i.was_deleted_at IS NOT NULL AND c.deleted_at IS NULL`,
      `SET deleted_at = (SELECT i.was_deleted_at FROM import_ids i WHERE i.project_id = ${P} AND i.kind = 'call' AND i.new_id = llm_calls.id), imported_at = (SELECT i.was_imported_at FROM import_ids i WHERE i.project_id = ${P} AND i.kind = 'call' AND i.new_id = llm_calls.id)`,
    ],
    ["stages' replaced stages", "stages", `SELECT rowid FROM stages WHERE created_in = ${P} AND replaces_stage_id IS NOT NULL`, "SET replaces_stage_id = NULL"],
    ["stages", "stages", `SELECT rowid FROM stages WHERE created_in = ${P}`],
    // A model config its import created, that nothing uses any more (as the app's removal of an unfinished import does).
    [
      "model configs its import created",
      "model_configs",
      `SELECT m.rowid FROM import_ids i JOIN model_configs m ON m.id = i.new_id WHERE i.project_id = ${P} AND i.kind = 'config' AND i.made = 1
         AND NOT EXISTS (SELECT 1 FROM stages s WHERE s.model_config_id = m.id)
         AND NOT EXISTS (SELECT 1 FROM llm_calls c WHERE c.model_config_id = m.id)
         AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'defaultModelConfigId' AND json_extract(value_json, '$') = m.id)`,
    ],
    ["import records", "import_ids", `SELECT rowid FROM import_ids WHERE project_id = ${P}`],
    [
      "fingerprints of its PDF",
      "image_fingerprints",
      `SELECT rowid FROM image_fingerprints WHERE pdf_sha256 = ${quote(project.pdf_sha256)} AND NOT EXISTS (SELECT 1 FROM projects WHERE pdf_sha256 = ${quote(project.pdf_sha256)} AND id <> ${P})`,
    ],
    ["the project", "projects", `SELECT rowid FROM projects WHERE id = ${P}`],
  ];
  for (const [label, table, select, change] of steps) {
    const { changed, done, refused } = inChunks(target, budget, table, select, change);
    if (changed > 0) console.log(`  ${label}: ${plural(changed, "row")} ${change && change !== "DELETE" ? "changed" : "removed"}`);
    if (!done) {
      console.log(budgetNote(target, budget));
      console.log(stoppedBy(refused));
      console.log(`Not done: run it again tomorrow (D1 counts the rows written per day, from 00:00 UTC). It continues where it stopped.`);
      return;
    }
  }
  console.log(budgetNote(target, budget));
  console.log(`"${project.name}" is gone. Its PDF and content stay in R2 until "Free up storage" (the settings) collects them, an hour from now or later.`);
});

// What other projects use of this one, in words: their pipelines' stages, their stages' and outputs' links to its
// stages, outputs and calls. Empty where it shares nothing.
function sharedWith(target: Target, P: string, STAGES: string, OUTPUTS: string, CALLS: string): string[] {
  const checks: [string, string][] = [
    ["a stage of it is in another project's pipeline", `SELECT COUNT(*) FROM pipeline_entries WHERE stage_id IN (${STAGES}) AND project_id <> ${P}`],
    ["another project's stage replaces one of it", `SELECT COUNT(*) FROM stages WHERE replaces_stage_id IN (${STAGES}) AND created_in <> ${P}`],
    ["another project's card of a dropped stage names one of its stages", `SELECT COUNT(*) FROM dropped_stages WHERE (stage_id IN (${STAGES}) OR after_stage_id IN (${STAGES})) AND project_id <> ${P}`],
    ["another project's stage read one of its outputs", `SELECT COUNT(*) FROM stage_inputs WHERE output_id IN (${OUTPUTS}) AND stage_id NOT IN (${STAGES})`],
    ["another project's output was made from one of its outputs", `SELECT COUNT(*) FROM output_inputs WHERE input_id IN (${OUTPUTS}) AND output_id NOT IN (${OUTPUTS})`],
    ["another project's output corrects one of its outputs", `SELECT COUNT(*) FROM outputs WHERE parent_output_id IN (${OUTPUTS}) AND stage_id NOT IN (${STAGES})`],
    ["another project's output names one of its calls", `SELECT COUNT(*) FROM outputs WHERE call_id IN (${CALLS}) AND stage_id NOT IN (${STAGES})`],
    ["another project's call was served from one of its calls", `SELECT COUNT(*) FROM llm_calls WHERE served_from IN (${CALLS}) AND (stage_id IS NULL OR stage_id NOT IN (${STAGES}))`],
  ];
  return checks.flatMap(([what, query]) => {
    const n = count(target, query);
    return n > 0 ? [`${what} (${plural(n, "row")})`] : [];
  });
}
