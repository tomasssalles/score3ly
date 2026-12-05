// Snapshots of what the Worker makes of realistic requests (docs/llm.md, "Calling the providers"), taken before the code
// review's batch 13 split llmRoutes.ts: the request key, the hash of the request as recorded, and the provider's HTTP
// request (its URL and body) for each real provider's adapter, at several efforts, with adaptive thinking and without an
// effort; and the config Test's. The requests are the replay fixture's (built by the app's prompts, schemas and stages:
// several images, cache marks, an assistant turn), each image given bytes, and one with an image of each media type and
// a cache mark on an image. Every provider answers 400, so nothing is billed and the test needs no answer's format. Only
// a change that means to change requests (the paid release) may update them.

import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sha256Hex } from "@score3ly/core";
import { createProject, testPlatform } from "./testPlatform.ts";
import app from "./index.ts";

let platform: Awaited<ReturnType<typeof testPlatform>>;
let env: Env;

before(async () => {
  platform = await testPlatform();
  env = platform.env;
  Object.assign(env as unknown as Record<string, string>, { SNAP_KEY: "snapshot-key" });
});

after(async () => {
  await platform.dispose();
});

function send(path: string, body?: unknown) {
  return app.request(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }, env);
}

const BYTES = Uint8Array.from({ length: 333 }, (_, i) => (i * 11 + 5) & 0xff);
const BASE64 = btoa(String.fromCharCode(...BYTES));

type Content = { type: string; recipeKey?: string; image?: unknown; cacheUpTo?: true; text?: string };
type Request = { system?: string; messages: { role: string; content: Content[] }[]; maxOutputTokens?: number; jsonSchema?: unknown };

function withImages(request: Request): Request {
  return {
    ...request,
    messages: request.messages.map((m) => ({
      ...m,
      content: m.content.map((c) => (c.type === "image" ? { ...c, image: { mediaType: "image/png", base64: BASE64 } } : c)),
    })),
  };
}

// An image of each media type, a cache mark on an image and on a text, two user turns around an assistant's.
const MIXED: Request = {
  system: "You read music.\nAnswer in JSON.",
  messages: [
    {
      role: "user",
      content: [
        { type: "text", text: "Systems on the page, \"quoted\", ü, 𝄞." },
        { type: "image", recipeKey: "1".repeat(64), image: { mediaType: "image/png", base64: BASE64 } },
        { type: "image", recipeKey: "2".repeat(64), image: { mediaType: "image/jpeg", base64: BASE64 }, cacheUpTo: true },
        { type: "text", text: "And this one?", cacheUpTo: true },
      ],
    },
    { role: "assistant", content: [{ type: "text", text: "{\"systems\":[]}" }] },
    { role: "user", content: [{ type: "image", recipeKey: "3".repeat(64), image: { mediaType: "image/webp", base64: BASE64 } }, { type: "text", text: "Look again." }] },
  ],
  maxOutputTokens: 1234,
  jsonSchema: { type: "object", properties: { systems: { type: "array", items: { type: "object", properties: { top: { type: "number" } }, required: ["top"] } } }, required: ["systems"], additionalProperties: false },
};

const FIXTURE_DIR = join(import.meta.dirname, "../../../fixtures/replay/fake/requests");
const REQUESTS: [string, Request][] = [
  ...["layout-1-p1-s4-round2.json", "analyze-1-all-round1.json", "extract-1-p1-s2-round1.json", "review-1-p1-s1-round1.json", "apply_review-1-p1-s1-round1.json"].map(
    (file): [string, Request] => [file, withImages(JSON.parse(readFileSync(join(FIXTURE_DIR, file), "utf8")))],
  ),
  ["mixed", MIXED],
];

const CONFIGS: [string, Record<string, unknown>][] = [
  ["anthropic opus 5.5 high", { provider: "anthropic", modelId: "claude-opus-5-5", effort: "high", pricing: { kind: "list" }, secrets: { apiKey: "SNAP_KEY" } }],
  ["anthropic opus 4.8 high (adaptive)", { provider: "anthropic", modelId: "claude-opus-4-8", effort: "high", pricing: { kind: "list" }, secrets: { apiKey: "SNAP_KEY" } }],
  ["anthropic haiku 4.5 (no effort)", { provider: "anthropic", modelId: "claude-haiku-4-5", pricing: { kind: "list" }, secrets: { apiKey: "SNAP_KEY" } }],
  ["bedrock opus 5.5 medium eu-central-1 geographic", { provider: "bedrock", modelId: "claude-opus-5-5", effort: "medium", region: "eu-central-1", routing: "geographic", pricing: { kind: "list" }, secrets: { apiKey: "SNAP_KEY" } }],
  ["ai-studio gemini 4 argon high", { provider: "ai-studio", modelId: "gemini-4-argon", effort: "high", pricing: { kind: "list" }, secrets: { apiKey: "SNAP_KEY" } }],
  ["openrouter opus 5.5 low", { provider: "openrouter", modelId: "claude-opus-5-5", effort: "low", account: "standard", pricing: { kind: "provider" }, secrets: { apiKey: "SNAP_KEY" } }],
];

// What each provider was sent, by its URL and body: the hash of both.
async function sentHash(input: RequestInfo | URL, init?: RequestInit): Promise<string> {
  let url: string;
  let body: string;
  if (input instanceof Request) {
    url = input.url;
    body = await input.text();
  } else {
    url = String(input);
    const b = init?.body;
    body = typeof b === "string" ? b : b instanceof Uint8Array ? new TextDecoder().decode(b) : b instanceof ArrayBuffer ? new TextDecoder().decode(new Uint8Array(b)) : String(b ?? "");
  }
  return sha256Hex(new TextEncoder().encode(`${url}\n${body}`));
}

// For each config and request: [request key, recorded request's hash, provider's request's hash]; the Test's last.
// Changed once on purpose by the paid release (batch 33): the fixture's requests name their images by new recipe keys
// (the straightened pages' recipes without a deskew version), so their keys and records; the providers' requests,
// which carry the images' bytes and not their keys, are as they were. Batch 34 (the prompts): analyze's, extract's,
// review's and apply_review's keys, records and providers' requests (their texts, schemas and issues, the replay's
// diff read); layout's, the mixed request and the Test unchanged. Made again with the fake fixture for the two-phase
// `layout` (version 4): its systems and crops differ, so every fixture request did, and layout's is now one of phase
// 2's later rounds; the mixed request and the Test unchanged.
const EXPECTED: Record<string, string[]> = {
  "anthropic opus 5.5 high layout-1-p1-s4-round2.json": ["7c36df61491ba47ec59e3e2277b433a6ecee0bc3522e2e49996b9a5d42fa9f03","0716b6d203fd6e00816b1c6071af91b37e803d79aba6d24921ac8174e18ff206","2745034d31a5b3f365eb3eabf9a4d0a2f53a7553950ae6d31e923cfd7f9597a7"],
  "anthropic opus 5.5 high analyze-1-all-round1.json": ["2eb956950899d062c7f231472a08744471cd0ddc5f619bdce05d89269e2f57be","7a47d0e9950bf2a660f60d42070f4ac1cf098d21b08668efec0f7cee7d805508","6eaa9b9f652b3c42b47a48e16b28919a16514cc0a0eb60296ee4cbdbec1eddb2"],
  "anthropic opus 5.5 high extract-1-p1-s2-round1.json": ["1b99bab450ccee9ff1a982464b97346df519234484f73054761da562b727a846","ef37a62d8e1c56131fff7d7714b6d246101151a346727ca85448ac9d4eff0459","c870985eb4ded309821fada6765a63d63dde6be1f126e2702eebcc64adb67be9"],
  "anthropic opus 5.5 high review-1-p1-s1-round1.json": ["7b4061fd57a80511df5c4c0300b2cb0e038b0f6313d6a3371bdc1678440eff8b","d41acf6c580851bc25c5e2511495a1a9e1cbdb12992612eaf54fc833f3415901","509519710d2f0626fc80b6240cc2a350df4c8c6a65ba1fe28ec85a55724c2c24"],
  "anthropic opus 5.5 high apply_review-1-p1-s1-round1.json": ["9cfe01e7196729415375ce2824a99e83f906860c0c8bc9eac6725088e5bd58d9","8237b75120d70f97198a2381278e60c087139a56e39ac44b83ef01a25308582c","49e6eb358d46b326a0a6de4ea74567c6c83e7883540d1684a42f7c9d91a9b0f8"],
  "anthropic opus 5.5 high mixed": ["d76340165e45bc1dbb1e402e9f4160294a40353cdae70f020efad0f706329ee9","8f6f768960f4792450ff1cf4336e5f5d7d0af2308a9054253df3add4337459a2","39203e410aade93ea3e9c3243878b822aa20889ed568dafaaca33d45940f5ff0"],
  "anthropic opus 5.5 high test": ["test:<uuid>","f20f4609c94bbf2ad4de61e5b075815e90fd2777a50deea670e8708b26fbbaf7","2743547e7bffa560858b77037a750e19e9702c1cacf75423c966c417ca244bcf"],
  "anthropic opus 4.8 high (adaptive) layout-1-p1-s4-round2.json": ["35895a0a6923ec8817040bd6e99fe5def2b8763a0bae735b3b488eb0fcbc9aea","0716b6d203fd6e00816b1c6071af91b37e803d79aba6d24921ac8174e18ff206","b0710f1cd5d62913e4b56aadc78d5bcf032ab572a6076f2738efc9d392004e41"],
  "anthropic opus 4.8 high (adaptive) analyze-1-all-round1.json": ["59a904da104bca53d53c2b0da0c9e395d248d0c231e366f45e999093fd669feb","7a47d0e9950bf2a660f60d42070f4ac1cf098d21b08668efec0f7cee7d805508","3367534b015a7ebf601402d9225294059782e1f0606dfb70284366d8d28944d3"],
  "anthropic opus 4.8 high (adaptive) extract-1-p1-s2-round1.json": ["38e1c81dca5958a4817b42e8694173d0a34bbeeb246abf2452ac8564a0eac446","ef37a62d8e1c56131fff7d7714b6d246101151a346727ca85448ac9d4eff0459","be7a631be8b23c2d67f4999834ac92254e61bd603c2dcf22964ddee982bb90f9"],
  "anthropic opus 4.8 high (adaptive) review-1-p1-s1-round1.json": ["cb6e92ff1b7268097292c8066ca400bbcf23d79d9c10cf90dc2fb8d1dc8928aa","d41acf6c580851bc25c5e2511495a1a9e1cbdb12992612eaf54fc833f3415901","e33debce4192ff926c547cc58fd94818834c44a91c88f829c59d0f25fc07cb85"],
  "anthropic opus 4.8 high (adaptive) apply_review-1-p1-s1-round1.json": ["25b4f927d81e0d8a6fc13d4537ce6aadf0802d865b73b50a99d56388c8c0ca4b","8237b75120d70f97198a2381278e60c087139a56e39ac44b83ef01a25308582c","01c39736e12d846f5b2dbb6ec67f7550ca935b1d4c3456e4468b6a0c63c01f36"],
  "anthropic opus 4.8 high (adaptive) mixed": ["b17dcb1dfb6e099417e7f44a7c7d4aab8a873e2fce409bac1bebedeea44c5b39","8f6f768960f4792450ff1cf4336e5f5d7d0af2308a9054253df3add4337459a2","8df103b1110d3c6650ea4212b9dd861a7d8a2e5a782d5f14872a174d83e49e4f"],
  "anthropic haiku 4.5 (no effort) layout-1-p1-s4-round2.json": ["d22d23002d266a0549909277d4db30183d847440f45a1d211deb2c2fa3c4506a","0716b6d203fd6e00816b1c6071af91b37e803d79aba6d24921ac8174e18ff206","f68db071a8c5929690e4f727b537f570eedea94aefdd07f08a685a964b990900"],
  "anthropic haiku 4.5 (no effort) analyze-1-all-round1.json": ["1d1273937688b580b934a42fae7abd80bd15edfcd605fbbad4345e429f385b77","7a47d0e9950bf2a660f60d42070f4ac1cf098d21b08668efec0f7cee7d805508","b0d71b5f91401bb6f0368cb6319f76b2e70f062afed4395a118c05cff8ae5e8b"],
  "anthropic haiku 4.5 (no effort) extract-1-p1-s2-round1.json": ["223aa15942077b3e7c6f8460e78ce152450d11361d26b9f29d0d1f4931e4150f","ef37a62d8e1c56131fff7d7714b6d246101151a346727ca85448ac9d4eff0459","8f01b9578b3a2544f9c5bef11d2fc645705e160ad3ba830e9ac982a5da2324b0"],
  "anthropic haiku 4.5 (no effort) review-1-p1-s1-round1.json": ["d09dac09640dd868190814509d844480a5b969cc98aa446b65563239c99daa81","d41acf6c580851bc25c5e2511495a1a9e1cbdb12992612eaf54fc833f3415901","20ee196201adc697127b1ecddf39e6be18364fc306b3406f64045d40b3ed5aec"],
  "anthropic haiku 4.5 (no effort) apply_review-1-p1-s1-round1.json": ["a3ea9778b62296260fe61e21e7292af0b1876d8a2afb2a10b0f00f6f9cce5c45","8237b75120d70f97198a2381278e60c087139a56e39ac44b83ef01a25308582c","c3e83cf239b8e554bb656b6524c6034351b6657adc9da1f89ddf3b993bc4e315"],
  "anthropic haiku 4.5 (no effort) mixed": ["d84cf891837376d8572d826bc0610b123293c1271d9159d84149fc409af4be36","8f6f768960f4792450ff1cf4336e5f5d7d0af2308a9054253df3add4337459a2","b9c8eda01066ac16ef737385a7d5139f9611c26f548832cefb011dc09ebd41df"],
  "bedrock opus 5.5 medium eu-central-1 geographic layout-1-p1-s4-round2.json": ["e88d514a6d1a48facb1bd44818665ff31eaa8c4aa822c1cc613223f7795b2abb","0716b6d203fd6e00816b1c6071af91b37e803d79aba6d24921ac8174e18ff206","a77bee5caac67f01dbf81d9cd26d9bdf851414b402b89787ba148ed41caf6b8f"],
  "bedrock opus 5.5 medium eu-central-1 geographic analyze-1-all-round1.json": ["fee5ed26af5e1a65dc0ebe6e455b6b944cf125befa02ca6264ba56f107948629","7a47d0e9950bf2a660f60d42070f4ac1cf098d21b08668efec0f7cee7d805508","0b4f47f8326382a7a5b5c37a5ecdcfbbdc26bf4059b2aa39b7ea772258b63e7a"],
  "bedrock opus 5.5 medium eu-central-1 geographic extract-1-p1-s2-round1.json": ["2ff461336eaeaa8f2554d3cef31642b0d91fb171de48c871b2d510aba9d5629f","ef37a62d8e1c56131fff7d7714b6d246101151a346727ca85448ac9d4eff0459","b65533bf3989f9010f81673eb61cc8cc4836cc8ad81d990f6d067b00c97d2382"],
  "bedrock opus 5.5 medium eu-central-1 geographic review-1-p1-s1-round1.json": ["e94c88809855cb8dc7c2314885378c449a4dce6d43c328b46b8fb5ce9d800050","d41acf6c580851bc25c5e2511495a1a9e1cbdb12992612eaf54fc833f3415901","9dacf74c403413463ee9683ec737980d13a825232310fb67f69dfb9e3da9949b"],
  "bedrock opus 5.5 medium eu-central-1 geographic apply_review-1-p1-s1-round1.json": ["f5c58250df2f0ca5e2f0759448b1d559b51fa5f680f53f8f2d64ed3a38a21c27","8237b75120d70f97198a2381278e60c087139a56e39ac44b83ef01a25308582c","9981efe1c1d347fc12bd2f66750a296b1212aeaad8abeeacb12bcc7531d17ba6"],
  "bedrock opus 5.5 medium eu-central-1 geographic mixed": ["aee74bc9f7beebe0ffee6e7136cd1e0a38d93041e4754c3d21bca7f516e02561","8f6f768960f4792450ff1cf4336e5f5d7d0af2308a9054253df3add4337459a2","6deeff93b4b908b6cc450c85f8691e2d0b2b9dab586e4efe5b0ac627b29af81a"],
  "ai-studio gemini 4 argon high layout-1-p1-s4-round2.json": ["e04168ff3d5485cf010986c727a7bd7505c2ce4435e8a9071a907d91ac741516","0716b6d203fd6e00816b1c6071af91b37e803d79aba6d24921ac8174e18ff206","2f46063bc7d38538508b682917163f9fc02cf44ee134f8724b877a14158d5f77"],
  "ai-studio gemini 4 argon high analyze-1-all-round1.json": ["4b8ad959467a183d5648cadcfd66e5a5ca7c533b531d0d831df9537bbac2c41c","7a47d0e9950bf2a660f60d42070f4ac1cf098d21b08668efec0f7cee7d805508","4c90738c9ae316ea64ce2cf64fd013b1560e33c2e4b47f9820003207e3e13659"],
  "ai-studio gemini 4 argon high extract-1-p1-s2-round1.json": ["78d87882280363e717e35351f41f1fd915281c82f8a6aa8ad99e472fcba29be6","ef37a62d8e1c56131fff7d7714b6d246101151a346727ca85448ac9d4eff0459","04b95fd28a216e6584922847f3cad85d7483784dd0ffad82d14feab5642609e2"],
  "ai-studio gemini 4 argon high review-1-p1-s1-round1.json": ["268fecadb49a73a24a71b4292ee4f3315bdab2e8b6017b61a4c5c5bf00cebdbe","d41acf6c580851bc25c5e2511495a1a9e1cbdb12992612eaf54fc833f3415901","6dbfa641a2c8e41e5ea18754a79a1cfeb6d5d955b3c12815b11260db0ed646a2"],
  "ai-studio gemini 4 argon high apply_review-1-p1-s1-round1.json": ["23f98fdddbe54424f1d9fc1c93e74209cb98d875643b9450d5a1b38b2bd29a7d","8237b75120d70f97198a2381278e60c087139a56e39ac44b83ef01a25308582c","e3ca142b047d981faaff18b9bea35a491418f4a440eb1563874f0511cb372184"],
  "ai-studio gemini 4 argon high mixed": ["698606f1a537e2b1c9769d1c4a3f8fe7a1c3edb65a1f38a3b7bc2261b5759582","8f6f768960f4792450ff1cf4336e5f5d7d0af2308a9054253df3add4337459a2","be224193981c7312e032196c4cf230ec9ddaa622f7c701d063152b889b145a72"],
  "openrouter opus 5.5 low layout-1-p1-s4-round2.json": ["04bb892c8f7746a3f3ff188953b6eeb04621d09be66fae4a71bb497450d3d0da","0716b6d203fd6e00816b1c6071af91b37e803d79aba6d24921ac8174e18ff206","f2f31bb4ee9f90ea1dcf4d1a2f077728a1fc1e70782a6cb3b1e8942c7340f573"],
  "openrouter opus 5.5 low analyze-1-all-round1.json": ["5e022e368d71497802740db0df793051eab01d6272cd379c0613f831396d482c","7a47d0e9950bf2a660f60d42070f4ac1cf098d21b08668efec0f7cee7d805508","1ded2247d13f4c22ec6473f2f3390fb69b21a19630e3824e74a9942cdb4d3bd4"],
  "openrouter opus 5.5 low extract-1-p1-s2-round1.json": ["e0dcf0cf491474409a50c599a6e59b17b777d6d2f932604eec87577dee319477","ef37a62d8e1c56131fff7d7714b6d246101151a346727ca85448ac9d4eff0459","9c975e35bfa01390e654397c56f17c597e657fccfa7711cb37db42177197ef1c"],
  "openrouter opus 5.5 low review-1-p1-s1-round1.json": ["a8d4dc4bbca310bb97d5db7f7a912b3d495414ab7b9db186cff1da65862f3acc","d41acf6c580851bc25c5e2511495a1a9e1cbdb12992612eaf54fc833f3415901","7f06fdeb492ee2320dfe357d8f712f79744bd5005af7333c5fe698c5da7edab4"],
  "openrouter opus 5.5 low apply_review-1-p1-s1-round1.json": ["23a33a58a921b364a71b4f11cd3c599741d8999b7284bd2592a03ade9faf97d2","8237b75120d70f97198a2381278e60c087139a56e39ac44b83ef01a25308582c","283845af563fe99d26a6776ec07c40f16521dbea5a80be04dc73816fb2e98f3b"],
  "openrouter opus 5.5 low mixed": ["6b9b9e60360d7d54d1579350602aae0cf6f3ab38e594b46b7bc321cd84dde272","8f6f768960f4792450ff1cf4336e5f5d7d0af2308a9054253df3add4337459a2","1c31fffa54184418e9936969d3112bb57f621c65ed74bb0f372d34228f73170c"],
};

test("realistic requests have the keys, records and provider requests they had", async () => {
  const realFetch = globalThis.fetch;
  const sent: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    sent.push(await sentHash(input, init));
    return new Response(JSON.stringify({ error: { type: "invalid_request_error", message: "snapshot", code: 400, status: "INVALID_ARGUMENT" } }), { status: 400, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  const got: Record<string, string[]> = {};
  try {
    for (const [label, fields] of CONFIGS) {
      const created = await send("/api/model-configs", { ...fields, name: label });
      assert.equal(created.status, 201, await created.clone().text());
      const config = (await created.json()) as { id: string };
      const pdf = new TextEncoder().encode(`a pdf for ${label}`);
      const project = (await (await createProject(env, pdf)).json()) as { id: string };
      const { stages } = (await (await app.request(`/api/projects/${project.id}/pipeline`, {}, env)).json()) as { stages: { id: string }[] };
      const started = await send(`/api/projects/${project.id}/stages/${stages[1].id}/start`, {
        stepVersion: 1,
        config: {},
        stageKey: crypto.randomUUID().replace(/-/g, "").repeat(2),
        pageCount: 1,
        inputIds: [],
        modelConfigId: config.id,
      });
      assert.equal(started.status, 200, await started.clone().text());
      for (const [name, request] of REQUESTS) {
        sent.length = 0;
        const response = await send(`/api/projects/${project.id}/stages/${stages[1].id}/llm`, { request, item: "p1", round: 1 });
        assert.equal(response.status, 200, await response.clone().text());
        await response.text();
        const row = await env.DB.prepare("SELECT request_key, request_sha256, status FROM llm_calls ORDER BY started_at DESC, rowid DESC LIMIT 1").first<{ request_key: string; request_sha256: string; status: string }>();
        assert.equal(row!.status, "error");
        assert.equal(sent.length, 1, `${label} ${name}: one request to the provider`);
        got[`${label} ${name}`] = [row!.request_key, row!.request_sha256, sent[0]];
      }
      if (label.startsWith("anthropic opus 5.5")) {
        sent.length = 0;
        await (await send(`/api/model-configs/${config.id}/test`)).text();
        const row = await env.DB.prepare("SELECT request_key, request_sha256 FROM llm_calls WHERE stage_id IS NULL").first<{ request_key: string; request_sha256: string }>();
        got[`${label} test`] = [row!.request_key.startsWith("test:") ? "test:<uuid>" : row!.request_key, row!.request_sha256, sent[0]];
      }
    }
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.deepEqual(got, EXPECTED);
});
