import { test } from "node:test";
import assert from "node:assert/strict";
import { checkStavesAnswer, checkSystemAnswer, STAVES_SCHEMA, stavesSystem, stavesText, systemLayoutSystem, SYSTEM_SCHEMA, systemText } from "@score3ly/prompts";
import { FakeProvider } from "./fake.ts";
import type { LlmRequest } from "./types.ts";

const ask = async (system: string, jsonSchema: Record<string, unknown>, text: string) => {
  const request: LlmRequest = { model: "fake", system, messages: [{ role: "user", content: [{ type: "text", text }] }], maxOutputTokens: 1000, jsonSchema };
  return (await new FakeProvider().send(request)).json;
};

// layout@2 (docs/stages/layout.md): the fake answers both phases' requests, so the pipeline runs with it.
test("the fake model accepts code's staves, grouped in pairs, and gives twelve where code found none", async () => {
  const bands = [0.1, 0.2, 0.4, 0.5, 0.7].map((center, i) => ({ center, confirmed: i !== 1 }));
  const checked = checkStavesAnswer(await ask(stavesSystem("magenta"), STAVES_SCHEMA, stavesText(1, bands, [])), bands);
  assert.ok(!("problem" in checked));
  assert.equal(checked.satisfied, true);
  assert.deepEqual(checked.systems, [["1", "2"], ["3", "4"], ["5"]]);

  const none = checkStavesAnswer(await ask(stavesSystem("magenta"), STAVES_SCHEMA, stavesText(1, [], [])), []);
  assert.ok(!("problem" in none));
  assert.equal(none.satisfied, false);
  assert.equal(none.missing.length, 12);
  assert.equal(none.systems.length, 6);
});

test("the fake model accepts code's proposal for a system, adding three bar lines where it has none", async () => {
  const place = { above: true, below: false };
  const drawn = { box: { left: 0.1, right: 0.9, top: 0.2, bottom: 0.8 }, barLines: [0.3, 0.6] };
  const accepted = checkSystemAnswer(await ask(systemLayoutSystem("magenta"), SYSTEM_SCHEMA, systemText(1, place, drawn, [])), drawn);
  assert.ok(!("problem" in accepted));
  assert.equal(accepted.satisfied, true);

  const bare = { ...drawn, barLines: [] };
  const added = checkSystemAnswer(await ask(systemLayoutSystem("magenta"), SYSTEM_SCHEMA, systemText(1, place, bare, [])), bare);
  assert.ok(!("problem" in added));
  assert.equal(added.satisfied, false);
  assert.deepEqual(added.missing.map((m) => m.x), [0.3, 0.5, 0.7]);
});
