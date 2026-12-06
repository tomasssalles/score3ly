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
// 2's later rounds; the mixed request and the Test unchanged. Made again for detection version 2 (braces inside code's
// proposed box): systems 1–3's boxes start further left, so analyze's, extract's, review's and apply_review's requests
// changed; layout's (system 4's second round), the mixed request and the Test unchanged. Made again for the band colour
// presets (layout's prompt version 2): layout's request (its instructions name the colour, its drawing is lighter)
// changed, the others unchanged.
const EXPECTED: Record<string, string[]> = {
  "anthropic opus 5.5 high layout-1-p1-s4-round2.json": ["62d6aeb78aaa546a71983145b2a96197e7e0d00377de6cd9a455f1e0d3721b62","8829ee66312551123a07b2f1ca9435b04de611bdc428f9047e8da706d085c0bb","8e512ea313376c678f9d78fc2a5ca4c91e54f0ff4a48d2890f7e1db56f84ab5a"],
  "anthropic opus 5.5 high analyze-1-all-round1.json": ["46ec26f49a3720d76a2ca6e8ea1ed0f5e4bbc806307c615ac24437c18d36e91a","e8b815e663845dcf42fa5aaecdac86072ef371ad062d4a3a1383d96e688cc647","6eaa9b9f652b3c42b47a48e16b28919a16514cc0a0eb60296ee4cbdbec1eddb2"],
  "anthropic opus 5.5 high extract-1-p1-s2-round1.json": ["6464cd70ec98ae277a2e68edb9508a2d64054e3453d7eb7dcb125b6a0208ab2d","d5d37501c1f5fd60850cc7746c1aca63014bdaa7763f798c1abe1080d739e239","c870985eb4ded309821fada6765a63d63dde6be1f126e2702eebcc64adb67be9"],
  "anthropic opus 5.5 high review-1-p1-s1-round1.json": ["483330cf205a201cce8cc194af9c9335a64f5c92cde3b50601b3af0105ffc5d2","3bc6cdcd66014e375d5f606e75814df64f906b7df2bda5007559e37ccf97d167","509519710d2f0626fc80b6240cc2a350df4c8c6a65ba1fe28ec85a55724c2c24"],
  "anthropic opus 5.5 high apply_review-1-p1-s1-round1.json": ["f2189d00c83162aa47e76f06624b9ac023c446c8e9cf42ab784026878f296eac","07a41d3847572220359f5d9dc7443dcfb7c70cbd1ec1270991c430cece501bd4","49e6eb358d46b326a0a6de4ea74567c6c83e7883540d1684a42f7c9d91a9b0f8"],
  "anthropic opus 5.5 high mixed": ["d76340165e45bc1dbb1e402e9f4160294a40353cdae70f020efad0f706329ee9","8f6f768960f4792450ff1cf4336e5f5d7d0af2308a9054253df3add4337459a2","39203e410aade93ea3e9c3243878b822aa20889ed568dafaaca33d45940f5ff0"],
  "anthropic opus 5.5 high test": ["test:<uuid>","f20f4609c94bbf2ad4de61e5b075815e90fd2777a50deea670e8708b26fbbaf7","2743547e7bffa560858b77037a750e19e9702c1cacf75423c966c417ca244bcf"],
  "anthropic opus 4.8 high (adaptive) layout-1-p1-s4-round2.json": ["65bf97c992dbac56c3e661fd3148a8dbd3a184de0f4360ff7e33a25cd942df17","8829ee66312551123a07b2f1ca9435b04de611bdc428f9047e8da706d085c0bb","6a3d33b13278c048a18389c35633ee758de7b3e963ef3ecbac6689e22982b7b6"],
  "anthropic opus 4.8 high (adaptive) analyze-1-all-round1.json": ["b4375604c1d062cc9454f0f0a6e9593a501f0354692240332c4d600b7669ae05","e8b815e663845dcf42fa5aaecdac86072ef371ad062d4a3a1383d96e688cc647","3367534b015a7ebf601402d9225294059782e1f0606dfb70284366d8d28944d3"],
  "anthropic opus 4.8 high (adaptive) extract-1-p1-s2-round1.json": ["2cacb12351f25db6a77b3758a02497d5a72602858ae67460fdc42bcae760f09f","d5d37501c1f5fd60850cc7746c1aca63014bdaa7763f798c1abe1080d739e239","be7a631be8b23c2d67f4999834ac92254e61bd603c2dcf22964ddee982bb90f9"],
  "anthropic opus 4.8 high (adaptive) review-1-p1-s1-round1.json": ["c8ee7e0f0775d1b45b13c196b6d6575778e4d147abc07979317f4853040ed2fd","3bc6cdcd66014e375d5f606e75814df64f906b7df2bda5007559e37ccf97d167","e33debce4192ff926c547cc58fd94818834c44a91c88f829c59d0f25fc07cb85"],
  "anthropic opus 4.8 high (adaptive) apply_review-1-p1-s1-round1.json": ["531db0be77d28fef543352f4a79fd591d65cf52727df2838519c747985881e59","07a41d3847572220359f5d9dc7443dcfb7c70cbd1ec1270991c430cece501bd4","01c39736e12d846f5b2dbb6ec67f7550ca935b1d4c3456e4468b6a0c63c01f36"],
  "anthropic opus 4.8 high (adaptive) mixed": ["b17dcb1dfb6e099417e7f44a7c7d4aab8a873e2fce409bac1bebedeea44c5b39","8f6f768960f4792450ff1cf4336e5f5d7d0af2308a9054253df3add4337459a2","8df103b1110d3c6650ea4212b9dd861a7d8a2e5a782d5f14872a174d83e49e4f"],
  "anthropic haiku 4.5 (no effort) layout-1-p1-s4-round2.json": ["2819bd63472fb3ba2fcf94dd47586e449b1f00ae4f563368128216dbb2b88970","8829ee66312551123a07b2f1ca9435b04de611bdc428f9047e8da706d085c0bb","23f7327f5543a822929ba03f9bbed9041d514fa6f0d1588dd7f4daf5bdd770e1"],
  "anthropic haiku 4.5 (no effort) analyze-1-all-round1.json": ["b63d921c3c92ae369a077a8c9b3df37d91d7632a63f86981cf0fa1c3a3f2d518","e8b815e663845dcf42fa5aaecdac86072ef371ad062d4a3a1383d96e688cc647","b0d71b5f91401bb6f0368cb6319f76b2e70f062afed4395a118c05cff8ae5e8b"],
  "anthropic haiku 4.5 (no effort) extract-1-p1-s2-round1.json": ["961c7240b4b1d780c16c494cda397257970dec23323a32c93bed8e70ffcedfc8","d5d37501c1f5fd60850cc7746c1aca63014bdaa7763f798c1abe1080d739e239","8f01b9578b3a2544f9c5bef11d2fc645705e160ad3ba830e9ac982a5da2324b0"],
  "anthropic haiku 4.5 (no effort) review-1-p1-s1-round1.json": ["e33a6e2f6004ad00dd34f74194915dcea76851a2232f4c8c2c1c30b5efed9674","3bc6cdcd66014e375d5f606e75814df64f906b7df2bda5007559e37ccf97d167","20ee196201adc697127b1ecddf39e6be18364fc306b3406f64045d40b3ed5aec"],
  "anthropic haiku 4.5 (no effort) apply_review-1-p1-s1-round1.json": ["82250dcd010619ad571c681f6ecefbbb228cbbd9b7454646ba28e9939a0e1588","07a41d3847572220359f5d9dc7443dcfb7c70cbd1ec1270991c430cece501bd4","c3e83cf239b8e554bb656b6524c6034351b6657adc9da1f89ddf3b993bc4e315"],
  "anthropic haiku 4.5 (no effort) mixed": ["d84cf891837376d8572d826bc0610b123293c1271d9159d84149fc409af4be36","8f6f768960f4792450ff1cf4336e5f5d7d0af2308a9054253df3add4337459a2","b9c8eda01066ac16ef737385a7d5139f9611c26f548832cefb011dc09ebd41df"],
  "bedrock opus 5.5 medium eu-central-1 geographic layout-1-p1-s4-round2.json": ["ace1c395e54c6924a61a2284882ac1deb4388a7525aff8c74bf21fb8e58a12c9","8829ee66312551123a07b2f1ca9435b04de611bdc428f9047e8da706d085c0bb","88bf1a3265648ea35a645520529622f651345f012159908f06c0d18f1bc63791"],
  "bedrock opus 5.5 medium eu-central-1 geographic analyze-1-all-round1.json": ["bd0a7e20ee671cba74bc6e9b2882b493ed4465ab498094d76732da75027d803b","e8b815e663845dcf42fa5aaecdac86072ef371ad062d4a3a1383d96e688cc647","0b4f47f8326382a7a5b5c37a5ecdcfbbdc26bf4059b2aa39b7ea772258b63e7a"],
  "bedrock opus 5.5 medium eu-central-1 geographic extract-1-p1-s2-round1.json": ["20e7cba964b1d85d34a053a1462372a917195ff3156b8bcf3f28446c6f08ca0a","d5d37501c1f5fd60850cc7746c1aca63014bdaa7763f798c1abe1080d739e239","b65533bf3989f9010f81673eb61cc8cc4836cc8ad81d990f6d067b00c97d2382"],
  "bedrock opus 5.5 medium eu-central-1 geographic review-1-p1-s1-round1.json": ["59ea57608649f6f3a3d2bdd885b90f40ec2e6626c1905c1a4c502fb07ca3c2a6","3bc6cdcd66014e375d5f606e75814df64f906b7df2bda5007559e37ccf97d167","9dacf74c403413463ee9683ec737980d13a825232310fb67f69dfb9e3da9949b"],
  "bedrock opus 5.5 medium eu-central-1 geographic apply_review-1-p1-s1-round1.json": ["f544e3fff510eac64629d065fb390d1bbd6fd85a37fcc153e70a8bc8ecbfc844","07a41d3847572220359f5d9dc7443dcfb7c70cbd1ec1270991c430cece501bd4","9981efe1c1d347fc12bd2f66750a296b1212aeaad8abeeacb12bcc7531d17ba6"],
  "bedrock opus 5.5 medium eu-central-1 geographic mixed": ["aee74bc9f7beebe0ffee6e7136cd1e0a38d93041e4754c3d21bca7f516e02561","8f6f768960f4792450ff1cf4336e5f5d7d0af2308a9054253df3add4337459a2","6deeff93b4b908b6cc450c85f8691e2d0b2b9dab586e4efe5b0ac627b29af81a"],
  "ai-studio gemini 4 argon high layout-1-p1-s4-round2.json": ["10bfd40d629abb91f5f16f16b9e27142742d05be503fa57fc0e915370387333b","8829ee66312551123a07b2f1ca9435b04de611bdc428f9047e8da706d085c0bb","ddf85073af832487162684ee9f59d1c80f22b0821b401f0f705134c9520f8849"],
  "ai-studio gemini 4 argon high analyze-1-all-round1.json": ["2a0ff4411f58061df9919977b834fa32e73d2e1f1243e0612635bfc49b450331","e8b815e663845dcf42fa5aaecdac86072ef371ad062d4a3a1383d96e688cc647","4c90738c9ae316ea64ce2cf64fd013b1560e33c2e4b47f9820003207e3e13659"],
  "ai-studio gemini 4 argon high extract-1-p1-s2-round1.json": ["44beeaae98ad35b1cc44744bf12cbbea06c6623d1d170359be4b80a347a1ca49","d5d37501c1f5fd60850cc7746c1aca63014bdaa7763f798c1abe1080d739e239","04b95fd28a216e6584922847f3cad85d7483784dd0ffad82d14feab5642609e2"],
  "ai-studio gemini 4 argon high review-1-p1-s1-round1.json": ["472ebb8986491642a8f1a8b66c3fd6911c31b727b41180925f416008f6b2b55d","3bc6cdcd66014e375d5f606e75814df64f906b7df2bda5007559e37ccf97d167","6dbfa641a2c8e41e5ea18754a79a1cfeb6d5d955b3c12815b11260db0ed646a2"],
  "ai-studio gemini 4 argon high apply_review-1-p1-s1-round1.json": ["836a9a656a0c344da52160f14b6e15526b64d8014770e324c592fe2d161df75d","07a41d3847572220359f5d9dc7443dcfb7c70cbd1ec1270991c430cece501bd4","e3ca142b047d981faaff18b9bea35a491418f4a440eb1563874f0511cb372184"],
  "ai-studio gemini 4 argon high mixed": ["698606f1a537e2b1c9769d1c4a3f8fe7a1c3edb65a1f38a3b7bc2261b5759582","8f6f768960f4792450ff1cf4336e5f5d7d0af2308a9054253df3add4337459a2","be224193981c7312e032196c4cf230ec9ddaa622f7c701d063152b889b145a72"],
  "openrouter opus 5.5 low layout-1-p1-s4-round2.json": ["0128a09fb5d0f23dd6e9bc13c21bce287eb65480966f0e1afb5cb680447c314d","8829ee66312551123a07b2f1ca9435b04de611bdc428f9047e8da706d085c0bb","d7736cc9c817091f6c1b5b67c94664a34093c88cdac7824a71e195d66f27c515"],
  "openrouter opus 5.5 low analyze-1-all-round1.json": ["e2aecf751997bd8ccfaf00f9393ea4490431e5a081e29e991f7f655811f77fef","e8b815e663845dcf42fa5aaecdac86072ef371ad062d4a3a1383d96e688cc647","1ded2247d13f4c22ec6473f2f3390fb69b21a19630e3824e74a9942cdb4d3bd4"],
  "openrouter opus 5.5 low extract-1-p1-s2-round1.json": ["9dea73cb4fcd1069ad8ce0bce8fd34e5fd4ce08a990a863dedeb3b771f02a200","d5d37501c1f5fd60850cc7746c1aca63014bdaa7763f798c1abe1080d739e239","9c975e35bfa01390e654397c56f17c597e657fccfa7711cb37db42177197ef1c"],
  "openrouter opus 5.5 low review-1-p1-s1-round1.json": ["49c9a1eb8b55b1332067b4180e843a78d26e73a1f41defb9ddd0fdd46221efc4","3bc6cdcd66014e375d5f606e75814df64f906b7df2bda5007559e37ccf97d167","7f06fdeb492ee2320dfe357d8f712f79744bd5005af7333c5fe698c5da7edab4"],
  "openrouter opus 5.5 low apply_review-1-p1-s1-round1.json": ["d5a5c682ad1cd3504a78710f5e0b2964bd0e5fbfd61062711b7afd1e6120c1ec","07a41d3847572220359f5d9dc7443dcfb7c70cbd1ec1270991c430cece501bd4","283845af563fe99d26a6776ec07c40f16521dbea5a80be04dc73816fb2e98f3b"],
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
