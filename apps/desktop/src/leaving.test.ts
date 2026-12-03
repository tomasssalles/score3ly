import { test } from "node:test";
import assert from "node:assert/strict";
import { leaveQuestion } from "./leaving.ts";

test("the question when the page holds back from being left: closing or reloading, the action first", () => {
  assert.equal(leaveQuestion(true).message, "Are you sure?");
  assert.deepEqual(leaveQuestion(true).buttons, ["Close", "Cancel"]);
  assert.match(leaveQuestion(true).detail, /^Closing will interrupt any running processes /);
  assert.deepEqual(leaveQuestion(false).buttons, ["Reload", "Cancel"]);
  assert.match(leaveQuestion(false).detail, /^Reloading will interrupt any running processes /);
});
