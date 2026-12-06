// Snapshots of the HTTP request each provider's adapter sends (docs/llm.md, "Calling the providers"), taken before the
// code review's batch 19 rebuilt the adapters on one skeleton: the URL, the method, the headers that don't vary by
// machine or time, and the body, for realistic requests (the replay fixture's, built by the app's prompts, schemas and
// stages, each image given bytes; one with an image of each media type, cache marks and an assistant turn; that one
// without a schema), at every effort and none, with and without adaptive thinking, on every adapter: Claude on
// Anthropic's API and on Bedrock (an API key, a key pair), Gemini on AI Studio and Vertex AI (two places), OpenRouter
// (both hosts). Every provider answers 400, so the test needs no answer's format. Only a change that means to change
// requests (the paid release) may update them. Batch 13's snapshots (llmRequestSnapshots.test.ts) cover the route.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sha256Hex } from "@score3ly/core";
import { createAdapter, type AdapterSettings } from "./index.ts";
import type { Effort, LlmContent, LlmRequest } from "./types.ts";

const BYTES = Uint8Array.from({ length: 333 }, (_, i) => (i * 11 + 5) & 0xff);
const BASE64 = btoa(String.fromCharCode(...BYTES));

type FixtureRequest = { system?: string; messages: { role: "user" | "assistant"; content: (LlmContent & { recipeKey?: string })[] }[]; maxOutputTokens: number; jsonSchema?: Record<string, unknown> };

// A request as the route sends it to an adapter: images with bytes, no recipe keys.
function toLlm(request: FixtureRequest, model: string): LlmRequest {
  return {
    model,
    ...(request.system ? { system: request.system } : {}),
    messages: request.messages.map((m) => ({
      role: m.role,
      content: m.content.map((c): LlmContent => {
        const mark = c.cacheUpTo ? { cacheUpTo: true as const } : {};
        return c.type === "image" ? { type: "image", image: { mediaType: c.image?.mediaType ?? "image/png", base64: BASE64 }, ...mark } : { type: "text", text: c.text, ...mark };
      }),
    })),
    maxOutputTokens: request.maxOutputTokens,
    ...(request.jsonSchema ? { jsonSchema: request.jsonSchema } : {}),
  };
}

const MIXED: FixtureRequest = {
  system: "You read music.\nAnswer in JSON.",
  messages: [
    {
      role: "user",
      content: [
        { type: "text", text: "Systems on the page, \"quoted\", ü, 𝄞." },
        { type: "image", image: { mediaType: "image/png", base64: "" } },
        { type: "image", image: { mediaType: "image/jpeg", base64: "" }, cacheUpTo: true },
        { type: "text", text: "And this one?", cacheUpTo: true },
      ],
    },
    { role: "assistant", content: [{ type: "text", text: "{\"systems\":[]}" }] },
    { role: "user", content: [{ type: "image", image: { mediaType: "image/webp", base64: "" } }, { type: "text", text: "Look again." }] },
  ],
  maxOutputTokens: 1234,
  jsonSchema: { type: "object", properties: { systems: { type: "array", items: { type: "object", properties: { top: { type: "number" } }, required: ["top"] } } }, required: ["systems"], additionalProperties: false },
};
const { jsonSchema: _, ...PLAIN } = MIXED;

const FIXTURE_DIR = join(import.meta.dirname, "../../../../fixtures/replay/fake/requests");
const REQUESTS: [string, FixtureRequest][] = [
  ...["layout-1-p1-s4-round2.json", "analyze-1-all-round1.json", "extract-1-p1-s2-round1.json", "review-1-p1-s1-round1.json", "apply_review-1-p1-s1-round1.json"].map(
    (file): [string, FixtureRequest] => [file, JSON.parse(readFileSync(join(FIXTURE_DIR, file), "utf8"))],
  ),
  ["mixed", MIXED],
  ["plain", PLAIN],
];

// A service account's key file, with a key made for the test: only the token endpoint sees what is signed with it.
async function serviceAccount(): Promise<string> {
  const keys = (await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const der = new Uint8Array((await crypto.subtle.exportKey("pkcs8", keys.privateKey)) as ArrayBuffer);
  const pem = `-----BEGIN PRIVATE KEY-----\n${Buffer.from(der).toString("base64")}\n-----END PRIVATE KEY-----\n`;
  return JSON.stringify({ type: "service_account", project_id: "my-project", client_email: "snap@my-project.iam.gserviceaccount.com", private_key: pem, token_uri: "https://oauth2.googleapis.com/token" });
}

type Adapter = [label: string, settings: Omit<AdapterSettings, "secrets"> & { secrets: Record<string, string> | "service account" }, model: string];

const ADAPTERS: Adapter[] = [
  ["anthropic", { provider: "anthropic", family: "claude", region: "", project: null, secrets: { apiKey: "snap-key" } }, "claude-opus-5-5"],
  ["bedrock key", { provider: "bedrock", family: "claude", region: "eu-central-1", project: null, secrets: { apiKey: "snap-key" } }, "eu.anthropic.claude-opus-5-5"],
  ["bedrock key pair", { provider: "bedrock", family: "claude", region: "eu-west-1", project: null, secrets: { accessKeyId: "AKIASNAP", secretAccessKey: "snap-secret" } }, "anthropic.claude-haiku-4-5-20251001-v1:0"],
  ["ai-studio", { provider: "ai-studio", family: "gemini", region: "", project: null, secrets: { apiKey: "snap-key" } }, "gemini-4-argon"],
  ["vertex europe-west4", { provider: "vertex", family: "gemini", region: "europe-west4", project: null, secrets: "service account" }, "gemini-4-argon"],
  ["vertex eu, another project", { provider: "vertex", family: "gemini", region: "eu", project: "other-project", secrets: "service account" }, "gemini-3.1-pro"],
  ["openrouter claude", { provider: "openrouter", family: "claude", region: "", project: null, secrets: { apiKey: "snap-key" } }, "anthropic/claude-opus-5.5"],
  ["openrouter gemini eu", { provider: "openrouter", family: "gemini", region: "eu", project: null, secrets: { apiKey: "snap-key" } }, "google/gemini-4-argon"],
];

const EFFORTS: (Effort | undefined)[] = [undefined, "low", "medium", "high", "xhigh", "max"];

// Headers that differ by machine, run or time (the SDKs' platform headers; AWS's signature and date), left out.
const VARYING = /^(x-stainless-|x-amz-date$|x-amz-security-token$)/;

async function describe(input: RequestInfo | URL, init?: RequestInit): Promise<string> {
  const request = new Request(input, init);
  const body = await request.text();
  const headers = [...request.headers.entries()]
    .filter(([name]) => !VARYING.test(name))
    // An AWS signature changes with the date: only which headers it signs is kept.
    .map(([name, value]) => [name, name === "authorization" && value.startsWith("AWS4-") ? value.replace(/Credential=[^,]*|Signature=\w+/g, "…") : value])
    .sort(([a], [b]) => (a < b ? -1 : 1));
  return [`${request.method} ${request.url}`, ...headers.map(([n, v]) => `${n}: ${v}`), "", body].join("\n");
}

// For each adapter and request: the hash of what was sent, for every effort, with and without adaptive thinking.
// Changed by the paid release's batch 34 (the prompts): every adapter's body for analyze, extract, review and
// apply_review (the replay's requests' texts, schemas and issues, diff read); layout's and the others unchanged.
// Changed by the update of Anthropic's clients to 1.x (2026-12-01): Claude's headers only, every body the same (diff
// read): on Anthropic's API `anthropic-version` 2026-10-21 (was 2023-06-01) and the key as `authorization: Bearer` (was
// `x-api-key`); on Bedrock no `anthropic-version` header (the version is in the body, `BEDROCK_API_VERSION`, unchanged);
// both, the SDK's version in `user-agent`, which every update of the clients changes.
// Made again with the fake fixture for the two-phase `layout` (version 4): its systems and crops differ, so every
// fixture request's body did, and layout's is now one of phase 2's later rounds; the mixed and plain unchanged.
// Made again for the band colour presets (layout's prompt version 2): layout's body (its instructions name the colour,
// its drawing is lighter), every adapter's; the others unchanged.
const EXPECTED: Record<string, string> = {
  "anthropic layout-1-p1-s4-round2.json": "636d94fb88a043e5fdaeeee8bbd8e32638a48c94e3006ffad112aa994bdb32ba",
  "anthropic analyze-1-all-round1.json": "20e4cbb63a8999ea90d611a99d5250413b520eabc52a3bbe991bce0da7c1a92c",
  "anthropic extract-1-p1-s2-round1.json": "031e4f992ff485b570669b747a7424c2292b55cc340ac01d3b6910022f238cd2",
  "anthropic review-1-p1-s1-round1.json": "fd6aa5f8b131a8bac37769e9877a6b61c7720c7170bd0b319827d3709130178f",
  "anthropic apply_review-1-p1-s1-round1.json": "d18a3390fbe4fede9179a37807704ac350df338bbfbe0367ba225cc1215299fe",
  "anthropic mixed": "e9c5b86fa01dd7bd462964b23a395e9c181a0c2a53efd391136454a2977108f3",
  "anthropic plain": "8389dc27eab4d617a8b99e6f7ddc1fe61fe44856b1348803c3682796cbab91c1",
  "bedrock key layout-1-p1-s4-round2.json": "90799123d28cf27971daa5b3ede3410ca93d19a874a3567682a643c4ea91504d",
  "bedrock key analyze-1-all-round1.json": "d1176ba7d8ae21cea48cb70d77296adc6d3dbc45ec5d7db602bbadf50a4590e1",
  "bedrock key extract-1-p1-s2-round1.json": "9b1a10d80021e5641d3153e1670305cabf6699a8534a912868414bda1449632c",
  "bedrock key review-1-p1-s1-round1.json": "17ab62a25376e13146e1b30465baab62c0460ca1751facfc019b1f1bda261df0",
  "bedrock key apply_review-1-p1-s1-round1.json": "70d11e2bf20b272f6a2be8ac0c02f74c5631572374465d72ae27dede8c704888",
  "bedrock key mixed": "f3236f258351f709293b456b5d5b4859bf628878cdfdb225aa5790d3cd88b910",
  "bedrock key plain": "f3541a9057b29fe6b27a11b6d03ab2f72ac4d5787ef29a331f15f2736b1241b5",
  "bedrock key pair layout-1-p1-s4-round2.json": "8ba08e875ab0b47390b7463796b828a4ecf19d28c319075bc36e5ab4a7da8251",
  "bedrock key pair analyze-1-all-round1.json": "df6fd3be8144794db9fac95a0824f42032466f664ce97f83789b87d848091739",
  "bedrock key pair extract-1-p1-s2-round1.json": "e7548d61a88cf3d48f8af7a03ee6b8a58743612eca9b01208c850517561e288f",
  "bedrock key pair review-1-p1-s1-round1.json": "c4d936fb6a79b023f4cb71cf1ae39daafea299a7652c456d964ed45368e1210c",
  "bedrock key pair apply_review-1-p1-s1-round1.json": "63c6b03ce0884ed5194e4e9afa03b8f4f346c0287cadfefdd19d81407bfabad7",
  "bedrock key pair mixed": "8617048abc034ac5b3238c966d05dfd8d490ad30d25c7f4f8d9f8384e783f81a",
  "bedrock key pair plain": "40934dd85650e5b056766aac777bccd0cfce772e8fc5d862456b6482d845a4c5",
  "ai-studio layout-1-p1-s4-round2.json": "8b5197966f9703c588749d7d0c8f5f750eb6184c37c662aa8cbf8c71907ec335",
  "ai-studio analyze-1-all-round1.json": "63e749f7d89c8968adf0dd27cd21c8aea84525da8ecb2ad952495fb54dbde6b2",
  "ai-studio extract-1-p1-s2-round1.json": "baf3448397d91d85030a2578d11014255ae5e746082313899a64c6d08eb28c35",
  "ai-studio review-1-p1-s1-round1.json": "9e84e87cb33ad17c49604bf35cc444e185b2820a3d3d54f207ce6e259a61c604",
  "ai-studio apply_review-1-p1-s1-round1.json": "ba9700da35eb55e37e0dd71c2a5d9a1c1c972a9002b4cecd8cf9dc69e1ef686f",
  "ai-studio mixed": "04053f111fa150973fc62cfab1514dfbbebbb10b10b129576ca3b94b8542e3a2",
  "ai-studio plain": "fdd31486d0d3c262dfbc902a936673e50a9a2be310ea6926b9bc9e8dc9b20c0b",
  "vertex europe-west4 layout-1-p1-s4-round2.json": "fc6d30d3294ea313f6ae30bded2fcc6c463c9ee17a4043b5c81bcc517afb21d6",
  "vertex europe-west4 analyze-1-all-round1.json": "9ce62d3d5919e903b046e8788f43c9c53568127ff6ed09c0793b15af204b1a14",
  "vertex europe-west4 extract-1-p1-s2-round1.json": "1afcde916f1f086151c29c5999b36e5a8ef4af4a88f1a288b5aa8fa6a7fd120f",
  "vertex europe-west4 review-1-p1-s1-round1.json": "15c3f70cb7c2299577307e2c908195f9f15a213a7b848e91f9ad59ce2390e60f",
  "vertex europe-west4 apply_review-1-p1-s1-round1.json": "0c20372b89c18244b90a4ec3352a5b2787725f3bc5b69685e541105646406bb5",
  "vertex europe-west4 mixed": "5233432527993c17b46924860de507aafa067dc3ab636d8ff68bf6ca23b4b24c",
  "vertex europe-west4 plain": "329e04e06e7470cd5f59c40dda730d66d972cc08bd65ce35aa80fdba4350a019",
  "vertex eu, another project layout-1-p1-s4-round2.json": "dfc60eea95fc4816f95b587175f949e7f77132fcef747f84ad5c049f5ee48dab",
  "vertex eu, another project analyze-1-all-round1.json": "4467e37f73bc8390ecf5d2b18cdba7ca2111a6c994732a03979fada8879e7af0",
  "vertex eu, another project extract-1-p1-s2-round1.json": "359ef1bee10794b94ae0aa69db45f8003fbcae1c2c133a1f7eb361e7a371020a",
  "vertex eu, another project review-1-p1-s1-round1.json": "dfb62a6421f80215bbca30e790c83ef1755ca5c75a8eb792dd6146bbdeab8e50",
  "vertex eu, another project apply_review-1-p1-s1-round1.json": "96033ffeca983571464124da184a19827640bb255a64688372cfe095a7259f51",
  "vertex eu, another project mixed": "21524d88dc0440454202081fe8ed637bef2421f7235f6c0760d03727dde25458",
  "vertex eu, another project plain": "2df3eee567e7ff61e63d842ea62955abd6b393d7557a52fae2bb04ae9feae15f",
  "openrouter claude layout-1-p1-s4-round2.json": "6fcc1a3b30ad7aa792541e5873b4b299eba0edbdeef36579248b6f65dc009f17",
  "openrouter claude analyze-1-all-round1.json": "06892b4a8dd31af8d073e96fdc0038f6640454347e1df2ad901f25b86aa44ed8",
  "openrouter claude extract-1-p1-s2-round1.json": "88a8db7be420a5d92b9674de8ab61a73dac5d3a5032537f9e86cee21e535182a",
  "openrouter claude review-1-p1-s1-round1.json": "b5aea9c942398c2d97c7ffef583b9b7f9123a0f3d0d96e687a1f8e413cca7a80",
  "openrouter claude apply_review-1-p1-s1-round1.json": "e9c0e2e2878ec0ae5faede01f1919e7a837c09e5642271513a41b0be9ec957a1",
  "openrouter claude mixed": "175eed0d7bea93b93fa1808882e40e91eeb284dae813d90f422633aa73604c6c",
  "openrouter claude plain": "8eb6a61ccf494a7afad8e3f9e429420c06ccf075758ca0016d7073edf7f0cfcd",
  "openrouter gemini eu layout-1-p1-s4-round2.json": "e5a7a695e6ed2405c0c4442c3559908ea740c408815897ac120ee183f6eb00fa",
  "openrouter gemini eu analyze-1-all-round1.json": "c0f6124ef43cab3aec4ee59be2466a76d0ddd9f0ae72fe511a9e250b9560dbd2",
  "openrouter gemini eu extract-1-p1-s2-round1.json": "4f7eeffba90818a7d56d7be690d29963e05997d6b8e53fe3569d10da6722b6d7",
  "openrouter gemini eu review-1-p1-s1-round1.json": "93d474cd3c9c067964b937b45a70443b40adc52a7940c70da1915a9fae2ea5e9",
  "openrouter gemini eu apply_review-1-p1-s1-round1.json": "f5eaa067427cde4b25958a5c866928d9d4178b825e8857eec966365599cf5147",
  "openrouter gemini eu mixed": "0f175a7ae5a46818b702ddbc46340d32b5598a9863b42787aebff5460f999eb4",
  "openrouter gemini eu plain": "244eb036a4a4869e15b6f69f2bf82427d070d79830cb97f1592c4d4dc672a554",
};

test("every adapter sends the requests it sent", async () => {
  const account = await serviceAccount();
  const got: Record<string, string> = {};
  for (const [label, settings, model] of ADAPTERS) {
    const sent: string[] = [];
    const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input instanceof Request ? input.url : input) === "https://oauth2.googleapis.com/token") {
        return Response.json({ access_token: "snap-token", expires_in: 3600, token_type: "Bearer" });
      }
      sent.push(await describe(input, init));
      return new Response(JSON.stringify({ error: { type: "invalid_request_error", message: "snapshot", code: 400, status: "INVALID_ARGUMENT" } }), { status: 400, headers: { "content-type": "application/json" } });
    }) as typeof fetch;
    const secrets = settings.secrets === "service account" ? { serviceAccount: account } : settings.secrets;
    const adapter = createAdapter({ ...settings, secrets }, { fetch: fake })!;
    for (const [name, request] of REQUESTS) {
      sent.length = 0;
      for (const effort of EFFORTS) {
        for (const adaptive of [false, true]) {
          const llm = { ...toLlm(request, model), ...(effort ? { effort } : {}), ...(adaptive ? { adaptiveThinking: true as const } : {}) };
          await assert.rejects(adapter.send(llm));
        }
      }
      assert.equal(sent.length, EFFORTS.length * 2, `${label} ${name}: one request per call`);
      got[`${label} ${name}`] = await sha256Hex(new TextEncoder().encode(sent.join("\n\n")));
    }
  }
  assert.deepEqual(got, EXPECTED);
});
