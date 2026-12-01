import { test } from "node:test";
import assert from "node:assert/strict";
import type { Message } from "@anthropic-ai/sdk/resources/messages";
import { fromMessage, toParams } from "./anthropic.ts";
import { createAdapter } from "./index.ts";
import { LlmError, type LlmRequest } from "./types.ts";

type Captured = { url: string; headers: Headers; body: any };

// Claude on Anthropic's API, as the Worker makes it.
function claude(apiKey: string, fetch: typeof globalThis.fetch) {
  return createAdapter({ provider: "anthropic", family: "claude", region: "", project: null, secrets: { apiKey } }, { fetch })!;
}

// A fetch that records the request and answers with a stream of server-sent events, as the API does.
function fakeFetch(events: object[], captured: Captured[], status = 200): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    captured.push({ url: String(input), headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) });
    if (status !== 200) {
      return new Response(JSON.stringify({ type: "error", error: { type: "error", message: "nope" } }), {
        status,
        headers: { "content-type": "application/json" },
      });
    }
    const sse = events.map((e: any) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join("");
    return new Response(sse, { status: 200, headers: { "content-type": "text/event-stream" } });
  }) as typeof fetch;
}

function answer(text: string, model = "claude-opus-5-5"): object[] {
  return [
    {
      type: "message_start",
      message: {
        id: "msg_1",
        type: "message",
        role: "assistant",
        model,
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 1200, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      },
    },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 42 } },
    { type: "message_stop" },
  ];
}

const request: LlmRequest = {
  model: "claude-opus-5-5",
  system: "You read music.",
  maxOutputTokens: 1000, messages: [
    {
      role: "user",
      content: [
        { type: "image", image: { mediaType: "image/png", base64: "iVBORw0KGgo=" } },
        { type: "text", text: "How many systems are on this page?" },
      ],
    },
  ],
  effort: "high",
  jsonSchema: { type: "object", properties: { systems: { type: "integer" } }, required: ["systems"] },
};

test("a request is sent as the Messages API expects, with the image first and no fallback model", async () => {
  const captured: Captured[] = [];
  const provider = claude("test-key", fakeFetch(answer('{"systems":6}'), captured));
  await provider.send(request);
  const [{ url, headers, body }] = captured;
  assert.match(url, /\/v1\/messages/);
  assert.equal(headers.get("authorization"), "Bearer test-key");
  assert.equal(headers.get("anthropic-beta"), null);
  assert.equal(body.model, "claude-opus-5-5");
  assert.equal(body.system, "You read music.");
  assert.equal(body.stream, true);
  assert.equal(body.fallbacks, undefined);
  assert.deepEqual(body.output_config, { effort: "high", format: { type: "json_schema", schema: request.jsonSchema } });
  assert.deepEqual(body.messages[0].content[0], {
    type: "image",
    source: { type: "base64", media_type: "image/png", data: "iVBORw0KGgo=" },
  });
  assert.equal(body.thinking, undefined); // thinking stays the model's default (adaptive on current models)
});

test("the effort and the output format are only sent when asked for", async () => {
  const captured: Captured[] = [];
  const provider = claude("k", fakeFetch(answer("hi", "claude-haiku-5-5"), captured));
  await provider.send({
    model: "claude-haiku-5-5",
    maxOutputTokens: 1000, messages: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
  });
  assert.equal(captured[0].body.output_config, undefined);
});

test("a part marked to cache up to it becomes a cache breakpoint; unmarked parts have none", async () => {
  const captured: Captured[] = [];
  const provider = claude("k", fakeFetch(answer("hi"), captured));
  await provider.send({
    model: "claude-opus-5-5",
    maxOutputTokens: 1000, messages: [
      {
        role: "user",
        content: [
          { type: "text", text: "The whole score.", cacheUpTo: true },
          { type: "image", image: { mediaType: "image/png", base64: "iVBORw0KGgo=" }, cacheUpTo: true },
          { type: "text", text: "This system." },
        ],
      },
    ],
  });
  const [text, image, last] = captured[0].body.messages[0].content;
  assert.deepEqual(text, { type: "text", text: "The whole score.", cache_control: { type: "ephemeral" } });
  assert.deepEqual(image.cache_control, { type: "ephemeral" });
  assert.deepEqual(last, { type: "text", text: "This system." });
});

test("an answer from another model than the one asked comes back with its usage, saying so, unparsed", async () => {
  const provider = claude("k", fakeFetch(answer('{"systems":6}', "claude-opus-5"), []));
  const response = await provider.send(request);
  assert.equal(response.unexpectedModel, "Asked claude-opus-5-5, but claude-opus-5 answered.");
  assert.equal(response.json, undefined);
  assert.deepEqual(response.usage, { inputTokens: 1200, outputTokens: 42, cacheReadTokens: 0, cacheWriteTokens: 0 });
});

test("the answer comes back with its text, parsed JSON and usage", async () => {
  const provider = claude("k", fakeFetch(answer('{"systems":6}'), []));
  const response = await provider.send(request);
  assert.equal(response.model, "claude-opus-5-5");
  assert.equal(response.stop, "end");
  assert.deepEqual(response.json, { systems: 6 });
  assert.deepEqual(response.usage, { inputTokens: 1200, outputTokens: 42, cacheReadTokens: 0, cacheWriteTokens: 0 });
});

test("an answer that should be JSON and isn't comes back with its usage, saying so", async () => {
  const provider = claude("k", fakeFetch(answer("six systems"), []));
  const response = await provider.send(request);
  assert.equal(response.json, undefined);
  assert.match(response.invalidJson ?? "", /isn't valid JSON: six systems/);
  assert.deepEqual(response.usage, { inputTokens: 1200, outputTokens: 42, cacheReadTokens: 0, cacheWriteTokens: 0 });
});

test("HTTP errors become typed errors that say whether to retry", async () => {
  for (const [status, kind, retryable] of [
    [401, "auth", false],
    [400, "bad_request", false],
    [429, "rate_limit", true],
    [529, "overloaded", true],
    [500, "server", true],
  ] as const) {
    const provider = claude("k", fakeFetch([], [], status));
    await assert.rejects(provider.send(request), (err: unknown) => {
      assert.ok(err instanceof LlmError);
      assert.deepEqual([err.kind, err.status, err.retryable], [kind, status, retryable]);
      return true;
    });
  }
});

// The provider's whole answer, not a part of it (decided 2026-11-06): a parsed message can break, or leave out what
// matters, when something unexpected comes back.
test("an HTTP error's message keeps the provider's whole answer, after the status", async () => {
  const provider = claude("k", fakeFetch([], [], 401));
  await assert.rejects(provider.send(request), (err: unknown) => err instanceof LlmError && err.message.startsWith("401 ") && err.message.includes('"message":"nope"'));
});

test("failures without an HTTP status say what went wrong", async () => {
  const cases: [string, typeof fetch, string][] = [
    ["no connection", (async () => { throw new TypeError("fetch failed"); }) as unknown as typeof fetch, "network"],
    [
      "broken JSON in the stream",
      (async () => new Response("event: message_start\ndata: {broken\n\n", { status: 200, headers: { "content-type": "text/event-stream" } })) as unknown as typeof fetch,
      "unreadable_response",
    ],
    [
      "a stream that ends without a message",
      (async () => new Response("", { status: 200, headers: { "content-type": "text/event-stream" } })) as unknown as typeof fetch,
      "unreadable_response",
    ],
  ];
  for (const [what, fetch, kind] of cases) {
    const provider = claude("k", fetch);
    await assert.rejects(provider.send(request), (err: unknown) => {
      assert.ok(err instanceof LlmError, what);
      assert.deepEqual([err.kind, err.status], [kind, undefined], what);
      return true;
    });
  }
});

test("a refusal says so, with its category", () => {
  const message = {
    model: "claude-opus-5-5",
    content: [],
    stop_reason: "refusal",
    stop_details: { type: "refusal", category: "cyber", explanation: null },
    usage: { input_tokens: 10, output_tokens: 0, cache_read_input_tokens: null, cache_creation_input_tokens: null },
  } as unknown as Message;
  const response = fromMessage(message);
  assert.equal(response.stop, "refusal");
  assert.equal(response.stopDetail, "cyber");
  assert.equal(response.text, "");
});

test("adaptive thinking is asked for only where the request says so", () => {
  assert.deepEqual(toParams({ ...request, adaptiveThinking: true }).thinking, { type: "adaptive" });
  assert.equal(toParams(request).thinking, undefined);
});

test("progress as the answer arrives: the text's and the thinking's characters, and the output tokens where an event counts them", async () => {
  const events = answer('{"systems":6}');
  events.splice(2, 0, { type: "content_block_delta", index: 0, delta: { type: "thinking_delta", thinking: "Counting." } });
  const seen: unknown[] = [];
  await claude("k", fakeFetch(events, [])).send(request, undefined, (p) => seen.push(p));
  assert.deepEqual(seen, [
    { textChars: 0, thinkingChars: 9, outputTokens: null },
    { textChars: 13, thinkingChars: 9, outputTokens: null },
    { textChars: 13, thinkingChars: 9, outputTokens: 42 },
  ]);
});

// One recorded call is one request (decided 2026-11-17): the SDK's own retries are off, so a call the provider may
// bill isn't sent again unseen; the stage's Retry is the retry policy.
test("Claude's adapters send a call once, also when the provider answers with a status the SDK would retry", async () => {
  for (const config of [{ provider: "anthropic", region: "" }, { provider: "bedrock", region: "eu-central-1" }] as const) {
    let sent = 0;
    const overloaded = (async () => {
      sent++;
      return new Response(JSON.stringify({ type: "error", error: { type: "overloaded_error", message: "busy" } }), { status: 529, headers: { "content-type": "application/json" } });
    }) as unknown as typeof fetch;
    await assert.rejects(createAdapter({ ...config, family: "claude", project: null, secrets: { apiKey: "k" } }, { fetch: overloaded })!.send(request), (err: unknown) => err instanceof LlmError && err.kind === "overloaded");
    assert.equal(sent, 1, config.provider);
  }
});
