// Deletes the rows of `output_inputs` that the outputs of `review` and `apply_review` stages got before they stopped
// recording inputs of their own (docs/database.md, "What a stage read", and "Maintenance scripts"): their stage's
// `stage_inputs` holds the same list, so nothing is lost. Until done, or until D1's daily limit of rows written refuses
// (or `--budget`'s rows written are spent); idempotent: run it once a day until it says none is left.
//
//   npm run d1:prune-inputs -w apps/worker -- --remote [--budget <rows written>]
//   npm run d1:prune-inputs -w apps/worker -- --local [--persist-to <folder>] [--budget <rows written>]

import { budgetNote, count, inChunks, main, parse, plural, stoppedBy } from "./d1Maintenance.ts";

const USAGE = "Usage: prune-output-inputs.ts --remote|--local [--persist-to <folder>] [--budget <rows written>]";

// The links to delete, by rowid: from the stages of those steps, through their outputs (an index), to their links (the
// primary key), so that no table is read whole.
const LINKS = `SELECT oi.rowid FROM stages s JOIN outputs o ON o.stage_id = s.id JOIN output_inputs oi ON oi.output_id = o.id WHERE s.step IN ('review', 'apply_review')`;

main(() => {
  const { target, budget } = parse(USAGE, {});
  const before = count(target, `SELECT COUNT(*) FROM (${LINKS})`);
  if (before === 0) {
    console.log("None left: no output of a review or apply_review stage has inputs of its own.");
    return;
  }
  const within = budget.left === Infinity ? "" : `, within ${plural(budget.left, "row")} written`;
  console.log(`${plural(before, "row")} of output_inputs belong to review and apply_review outputs. Deleting${within}…`);
  const { changed, done, refused } = inChunks(target, budget, "output_inputs", LINKS);
  console.log(`Deleted ${plural(changed, "row")}. ${budgetNote(target, budget)}`);
  if (done) {
    console.log("None left: done.");
    return;
  }
  console.log(stoppedBy(refused));
  console.log(`${plural(before - changed, "row")} left: run it again tomorrow (D1 counts the rows written per day, from 00:00 UTC).`);
});
