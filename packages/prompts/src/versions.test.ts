// The prompt-version guard (docs/overview.md, §7.2; code review D15).
// A prompt's version is in its step's stage key, but its texts are partly generated (music.ts from symbolic.ts' lists,
// the schemas from lensForm.ts' parts): a change there changes what is sent without anyone raising the version, and a
// re-run then reuses the done stages made with the old prompt. So each LLM stage's texts and schemas are hashed here,
// pinned beside the version they were written under: a changed text fails this test until its version is raised and
// the new hash pinned with it.
//
// What is hashed: every text a stage sends that doesn't depend on the project (system prompts, fixed texts), the text
// builders on fixed inputs (their wording around the request), the images' labels, and the answer's schema(s). Not
// the limits on output tokens: a parameter, not the prompt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  ANALYZE_PAGE_SCHEMA,
  ANALYZE_PAGE_SYSTEM,
  ANALYZE_PROMPT_VERSION,
  ANALYZE_SCORE_SCHEMA,
  ANALYZE_SCORE_SYSTEM,
  ANALYZE_SCORE_TEXT,
  APPLY_REVIEW_PROMPT_VERSION,
  APPLY_REVIEW_SCHEMA,
  APPLY_REVIEW_SYSTEM,
  EXTRACT_PROMPT_VERSION,
  EXTRACT_SCHEMA,
  EXTRACT_SYSTEM,
  LAYOUT_FIRST,
  LAYOUT_PROMPT_VERSION,
  LAYOUT_ROUNDS,
  LAYOUT_SCHEMA,
  LAYOUT_SYSTEM,
  LAYOUT2_PROMPT_VERSION,
  LAYOUT2_ROUNDS,
  STAVES_SCHEMA,
  stavesSystem,
  systemLayoutSystem,
  SYSTEM_SCHEMA,
  type StaffAction,
  type StavesAnswer,
  type SystemAction,
  type SystemAnswer,
  stavesText,
  systemText,
  REVIEW_PROMPT_VERSION,
  REVIEW_SCHEMA,
  REVIEW_SYSTEM,
  analyzePageText,
  applyReviewIssuesText,
  applyReviewLogText,
  applyReviewText,
  extractImageLabels,
  extractText,
  layoutCheck,
  reviewIssuesText,
  reviewLogText,
  reviewScoreText,
  reviewText,
} from "./index.ts";

type Prompt = { version: number; parts: unknown };

// layout@2's texts on fixed inputs: every round, with a history holding every kind of code's action.
const STAVES_ANSWER: StavesAnswer = {
  staves: [{ n: 1, verdict: "good", y: -1, lines: 5 }, { n: 2, verdict: "off", y: 0.5, lines: 5 }, { n: 3, verdict: "notStaff", y: -1, lines: 0 }],
  missing: [{ y: 0.7, lines: 5 }],
  systems: [["1", "2"], ["m1"]],
  severelySkewed: false,
  satisfied: false,
  note: "<note>",
};
const STAFF_ACTIONS: StaffAction[] = [
  { kind: "kept", staff: "1", now: 1 },
  { kind: "found", staff: "2", given: 0.5, found: 0.501, now: 2 },
  { kind: "removed", staff: "3" },
  { kind: "notFound", staff: "m1", given: 0.7, now: 3 },
  { kind: "offAgain", staff: "2", rejected: 0.465, given: 0.47, found: null, now: 2 },
  { kind: "offAgain", staff: "2", rejected: 0.465, given: 0.47, found: 0.472, now: 2 },
];
const SYSTEM_ANSWER: SystemAnswer = {
  box: { left: 0.1, right: 0.9, top: 0.2, bottom: 0.8 },
  rightExact: false,
  barLines: [{ n: 1, verdict: "good", x: -1, exact: false }, { n: 2, verdict: "off", x: 0.5, exact: true }, { n: 3, verdict: "notBarLine", x: -1, exact: false }],
  missing: [{ x: 0.6, exact: false }],
  satisfied: false,
  note: "<note>",
};
const SYSTEM_ACTIONS: SystemAction[] = [
  { kind: "removed", barLine: 3, x: 0.7 },
  { kind: "snapped", line: { barLine: 1 }, given: 0.3, to: 0.301, now: 1 },
  { kind: "snapped", line: { edge: "right" }, given: 0.9, to: 0.902 },
  { kind: "corrected", line: { missing: 1 }, snapped: 0.6, given: 0.59, to: 0.585, now: 3 },
  { kind: "corrected", line: { barLine: 1 }, snapped: 0.301, given: 0.299, to: null, now: 1 },
  { kind: "kept", line: { barLine: 2 }, given: 0.5, why: "exact", now: 2 },
  { kind: "kept", line: { edge: "right" }, given: 0.9, why: "noLine" },
  { kind: "oldEdge", edge: "right", from: 0.8, to: 0.9, at: 0.801, now: 4 },
];
const BANDS = [{ center: 0.3, confirmed: true }, { center: 0.7, confirmed: false }];
const LAYOUT2_DRAWN = { box: { left: 0.1, right: 0.9, top: 0.2, bottom: 0.8 }, barLines: [0.3, 0.5] };
const rounds = <T,>(text: (round: number, history: T[]) => string, entry: T) =>
  Array.from({ length: LAYOUT2_ROUNDS }, (_, i) => text(i + 1, Array.from({ length: i }, () => entry)));

const R = { request: ["<request>"] };
const ENTRY = { entry: "<entry>" };

// Each stage: its prompt version, and everything of its prompt that doesn't come from the project.
const PROMPTS: Record<string, Prompt> = {
  layout: {
    version: LAYOUT_PROMPT_VERSION,
    parts: [LAYOUT_SYSTEM, LAYOUT_FIRST, Array.from({ length: LAYOUT_ROUNDS }, (_, i) => layoutCheck(i + 1)), LAYOUT_SCHEMA],
  },
  layout2: {
    version: LAYOUT2_PROMPT_VERSION,
    parts: [
      stavesSystem,
      rounds((round, history) => stavesText(round, BANDS, history), { answer: STAVES_ANSWER, actions: STAFF_ACTIONS }),
      STAVES_SCHEMA,
      systemLayoutSystem,
      rounds((round, history) => systemText(round, { above: true, below: true }, LAYOUT2_DRAWN, history), { answer: SYSTEM_ANSWER, actions: SYSTEM_ACTIONS }),
      [systemText(1, { above: false, below: true }, LAYOUT2_DRAWN, []), systemText(1, { above: true, below: false }, { ...LAYOUT2_DRAWN, barLines: [] }, [])],
      SYSTEM_SCHEMA,
    ],
  },
  analyze: {
    version: ANALYZE_PROMPT_VERSION,
    parts: [ANALYZE_PAGE_SYSTEM, [analyzePageText(3, []), analyzePageText(3, [5]), analyzePageText(3, [5, 6, 7])], ANALYZE_PAGE_SCHEMA, ANALYZE_SCORE_SYSTEM, ANALYZE_SCORE_TEXT, ANALYZE_SCORE_SCHEMA],
  },
  extract: {
    version: EXTRACT_PROMPT_VERSION,
    parts: [EXTRACT_SYSTEM, [extractImageLabels(1, false, false), extractImageLabels(3, true, true)], extractText(R), EXTRACT_SCHEMA],
  },
  review: {
    version: REVIEW_PROMPT_VERSION,
    parts: [REVIEW_SYSTEM, reviewScoreText(R, R), reviewIssuesText(R, R), reviewLogText(4, [ENTRY, ENTRY]), reviewText(R), REVIEW_SCHEMA],
  },
  apply_review: {
    version: APPLY_REVIEW_PROMPT_VERSION,
    parts: [APPLY_REVIEW_SYSTEM, applyReviewIssuesText(R, R), applyReviewLogText(4, [ENTRY, ENTRY]), applyReviewText(R), APPLY_REVIEW_SCHEMA],
  },
};

// The hashes, each with the version it was pinned at. A text or schema changed on purpose: raise the stage's prompt
// version and pin both here (the failure prints the new hash).
const PINNED: Record<string, { version: number; sha256: string }> = {
  layout: { version: 4, sha256: "8f0cb80515f87811a6e120ed0c33276d0ae1430271cd1cdd2417ac9aafb225e1" },
  layout2: { version: 4, sha256: "feb2d42df9251d8e98023e69fda3547b6b472408349a8b2a436a707974c1f2ff" },
  analyze: { version: 8, sha256: "1dfd77a49270180a76f8ad3de8e1a5edb9a57945de4d3702cb9fd83c064f01da" },
  extract: { version: 8, sha256: "f218615bce9ef85e15b6387fdf1f0dab65aa39e3e12775f31ba42712ae30cacf" },
  review: { version: 8, sha256: "d46c215fc5aff00335f59d6c5dc456397858fd0eae34205b22938a7c6ce44788" },
  apply_review: { version: 8, sha256: "2660bd0d8e3c6614aa6ef6c7a556bef9ff69eef5a9aea48b5ed87d3e5bde3ffd" },
};

const promptHash = (parts: unknown) => createHash("sha256").update(JSON.stringify(parts)).digest("hex");

// What doesn't match: a stage whose prompt changed at its pinned version, or whose version moved without its hash.
function guardProblems(prompts: Record<string, Prompt>, pinned: Record<string, { version: number; sha256: string }>): string[] {
  return Object.entries(prompts).flatMap(([stage, { version, parts }]) => {
    const sha256 = promptHash(parts);
    const pin = pinned[stage];
    if (pin && pin.version === version && pin.sha256 === sha256) return [];
    return [
      `${stage}: its prompt is ${sha256} at version ${version}, pinned as ${pin?.sha256} at version ${pin?.version}. ` +
        (pin && pin.sha256 !== sha256 && pin.version === version
          ? "Its texts or schema changed: raise its prompt version, then pin the new hash with it."
          : "Pin the hash with the version."),
    ];
  });
}

test("each stage's prompt (texts and schemas) is pinned to its prompt version", () => {
  assert.deepEqual(Object.keys(PINNED), Object.keys(PROMPTS));
  assert.deepEqual(guardProblems(PROMPTS, PINNED), []);
});

test("the guard fails when a text changes alone, and when a version moves without its hash", () => {
  const changed = { ...PROMPTS, extract: { ...PROMPTS.extract, parts: [...(PROMPTS.extract.parts as unknown[]), "one more sentence"] } };
  const problems = guardProblems(changed, PINNED);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^extract: .*raise its prompt version/);
  const raised = { ...PROMPTS, review: { ...PROMPTS.review, version: PROMPTS.review.version + 1 } };
  assert.match(guardProblems(raised, PINNED).join(), /^review: .*Pin the hash with the version/);
  // Raised and pinned together: passes.
  const pinned = { ...PINNED, extract: { version: PROMPTS.extract.version, sha256: promptHash(changed.extract.parts) } };
  assert.deepEqual(guardProblems(changed, pinned), []);
});
