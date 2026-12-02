// The replay fixtures' recorded answers agree with their providers' raw answers (docs/overview.md §12, "Fixtures of
// real projects"): for every call recorded with a response, the answer its provider's adapter reads from the stored
// `raw` is the stored `text` the replay serves, and the stored `json` is that text parsed. A fixture patched by hand
// (fixtures/replay/<name>/PATCHES.md) or an adapter that reads its provider's answers differently fails here, not later,
// when someone rebuilds answers from `raw`. The fake provider's `raw` holds no answer, so its calls are skipped.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { unzipSync } from "fflate";
import type { Message } from "@anthropic-ai/sdk/resources/messages";
import type { GenerateContentResponse } from "@google/genai";
import type { Provider } from "@score3ly/core";
import { fromMessage } from "../apps/worker/src/llm/anthropic.ts";
import { fromResult } from "../apps/worker/src/llm/google.ts";
import { fromCompletion } from "../apps/worker/src/llm/openrouter.ts";
import type { LlmRequest } from "../apps/worker/src/llm/types.ts";
import { FIXTURES } from "./appServers.ts";

type Stored = { text: string; json?: unknown; model: string; raw: unknown };

// What each provider's adapter makes of its raw answer; null for providers whose raw holds no answer.
function answerOf(provider: Provider, stored: Stored): string | null {
  // The request only names the model, for an answer that doesn't.
  const request = { model: stored.model } as LlmRequest;
  switch (provider) {
    case "anthropic":
    case "bedrock":
      return fromMessage(stored.raw as Message).text;
    case "ai-studio":
    case "vertex":
      return fromResult(stored.raw as GenerateContentResponse, request).text;
    case "openrouter":
      return fromCompletion(stored.raw as Parameters<typeof fromCompletion>[0], request).text;
    case "fake":
    case "fake-dev":
      return null;
  }
}

for (const file of readdirSync(FIXTURES).filter((f) => f.endsWith(".s3l"))) {
  test(`${file}: every recorded answer is what its adapter reads from its raw answer`, () => {
    const zip = unzipSync(readFileSync(join(FIXTURES, file)));
    const rows = JSON.parse(new TextDecoder().decode(zip["project.json"])) as {
      llm_calls: { id: string; model_config_id: string; response_sha256: string | null }[];
      model_configs: { id: string; provider: Provider }[];
    };
    const providers = new Map(rows.model_configs.map((c) => [c.id, c.provider]));
    for (const call of rows.llm_calls) {
      if (!call.response_sha256) continue;
      const provider = providers.get(call.model_config_id);
      assert.ok(provider, `call ${call.id}: its model config isn't in the file`);
      const bytes = zip[`content/${call.response_sha256}`];
      assert.ok(bytes, `call ${call.id}: its response isn't in the file`);
      const stored = JSON.parse(new TextDecoder().decode(bytes)) as Stored;
      const answer = answerOf(provider, stored);
      if (answer !== null) assert.equal(stored.text, answer, `call ${call.id} (${provider}): its text isn't what its raw answer says`);
      if (stored.json !== undefined) assert.deepEqual(stored.json, JSON.parse(stored.text), `call ${call.id}: its json isn't its text parsed`);
    }
  });
}
