// Snapshots of the request keys and of the recorded requests (docs/overview.md §5.2, docs/llm.md), taken before the
// code review's batch 7 moved the key, hash and base64 code into @score3ly/core: the same request must give the same
// key, or every LLM call is paid again. The requests are the replay fixture's (fixtures/replay/fake/requests: built by
// the app's prompts, schemas and stages), each image given bytes. Only a change that means to change request keys (the
// paid release) may update them.

import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createProject, testPlatform } from "./testPlatform.ts";
import app from "./index.ts";

let platform: Awaited<ReturnType<typeof testPlatform>>;
let env: Env;

before(async () => {
  platform = await testPlatform();
  env = platform.env;
  (env as unknown as Record<string, string>).DEV_PROVIDERS = "true";
});

after(async () => {
  await platform.dispose();
});

function send(path: string, body: unknown) {
  return app.request(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, env);
}

// Every byte value, so that the base64 decoding before the recorded hash is tested whole.
const BYTES = Uint8Array.from({ length: 777 }, (_, i) => (i * 7 + (i >> 8)) & 0xff);
const BASE64 = btoa(String.fromCharCode(...BYTES));

type Content = { type: string; recipeKey?: string; image?: unknown };

function withImages(request: { messages: { content: Content[] }[] }): unknown {
  return {
    ...request,
    messages: request.messages.map((m) => ({
      ...m,
      content: m.content.map((c) => (c.type === "image" ? { ...c, image: { mediaType: "image/png", base64: BASE64 } } : c)),
    })),
  };
}

// For each fixture request and effort: the request key, and the hash of the request as recorded. Changed once on
// purpose by the paid release (batch 33): the fixture's requests name their images by new recipe keys (the
// straightened pages' recipes without a deskew version), and nothing else in them changed. Batch 34 (the prompts): every
// request of analyze, extract, review and apply_review (texts, schemas, issues: the replay's diff read); layout's not.
// Made again with the fake fixture for the two-phase `layout` (version 4): other systems, crops and layout calls, so
// every request. Made again for detection version 2 (braces inside code's proposed box): systems 1–3's boxes start
// further left, so layout's requests for them and every later request but extract's of system 5 changed.
const EXPECTED: Record<string, [string, string]> = {
  "analyze-1-all-round1.json high": ["261229820cd60b2220ce203b374725ea0bc7096e54c70bc4f551324d39f457f0", "59b4c76e9925a9b5e8c426c8aaefac758f1813f8f07c14dc1e1a63beb92521b3"],
  "analyze-1-p1-round1.json high": ["6a6cff5ded8cabb013cef51a67378a27a20fba9d692daeb2d5b11d7ec2fa5fd9", "00839fd2d18a98038ed902549e7c53b0f2a25512b07fe4375a734a2bd7d55c81"],
  "apply_review-1-p1-s1-round1.json high": ["278dd500561f0b1906123c9aead188729fe8691582aaa3062118045ad8a7a465", "fe46faa0bf5307f4d9717a1dac5160969bbfa4c344e983214aa36376eae644c9"],
  "apply_review-1-p1-s2-round1.json high": ["cdaed5b0b8574bdf9c2dfda533cb1754dc3f3604508f8a1d9cb3729fcaa2a0df", "060a391da50b164de2081da9beccdc263ca0979f3a81bdd268f9c0d93ae566c2"],
  "extract-1-p1-s1-round1.json high": ["496da3704f1dfd8f2024082dd77ae9e8d2432585dbcdc1e0f2953fd1f4da0836", "4b7edcee19124e71ac9dcab61fecf4072f92198627fa7ddfbd176fe2642710a0"],
  "extract-1-p1-s2-round1.json high": ["92d1f88f21907f72cda801e1f40f6e4c328bb175c3348bb79ec98ceadeee8c67", "afb65c859a7d93929416137bbe1374ab84937804a17b247f77e855fcc4b6e493"],
  "extract-1-p1-s3-round1.json high": ["8b26b3af3e5cf4ed877a3d11488e0a58e06102b87e2495f897aa466540e14666", "229365a63fb865a9a3a7575cfa6dc0d064334dddfa7c9108085801a78e5f24d0"],
  "extract-1-p1-s4-round1.json high": ["2663f37a4a5d3a65c52a5e07c8f5b17503ead322c38937e5de62a55ef5565589", "1b48101d543ab72d152bf8250b32a375b7986779e857e4f83253384dc3343955"],
  "extract-1-p1-s5-round1.json high": ["7f830086513ab5ab02746f3bc53165381b95d0e6d4b3c87f368011c2d93f476a", "40ec59e285fcd0afa7c2e4f9930884cb745ca0cbabc018788910305b0eba4994"],
  "layout-1-p1-round1.json high": ["d74bc7a66af7dd1dfd0bbdfc1f447a14c32df03fa3e2ea740ae8a80617faf0ff", "79011567cf38a1fa85f0a8939b05ce607f59d9c3bcd140b8ded6b97bed35c8ed"],
  "layout-1-p1-s1-round1.json high": ["18d18d0159ce2147f8b7603d2c354db48db4bd1cf8e31dda73711640094818f1", "925c4abce5487cd0b3faea82e9786d66cc5258ac0808cfa4829c5203a5376886"],
  "layout-1-p1-s2-round1.json high": ["3d84fb634729ea69205958a07266a602867da20099a6d29c750f23b0509a884b", "462e45631f169377b3dd0661375703c4e0746c388fd226e215dd065ab1569c8f"],
  "layout-1-p1-s3-round1.json high": ["6b8892d0d2358f7d65dfb00ac161ed6b6414fcb77a8c6c18f3c8e07c00b4ff6d", "a2aec2687f0cbca4cd1df8b27a9d4be0eb84354c14d161ed0524bb7afd54e1b6"],
  "layout-1-p1-s4-round1.json high": ["567aa88bf1ec91ed59829289325ffceb8b08981ce0947429fc361c67d62f768f", "84ed927bf7c048d551952ba756661d4f176a975d291b9a33e68e01e9fa7022cb"],
  "layout-1-p1-s4-round2.json high": ["c6cc5497dc05930c3697f938bb9e6794f4fcef57b5b141fc4fcc6e1fedf8bc22", "28289aa66d18e5fa4098f95895f399e635bc4ed5f4f1932f91202f8d6a22ae64"],
  "layout-1-p1-s5-round1.json high": ["101da27b09c1a24e48b4b4b8bca90555b9d363ccc57bee7f6ac7b9aa791b8c47", "793addf8c1db0ea23d16af92953aa468761d85738e7518f16c201fc39451ba5d"],
  "layout-1-p1-s5-round2.json high": ["bf1be09f5c3b37ac3bdbc4b26b5b5d115ae7e22416c1b3fbca01d93c5d2f9a79", "1f0a7913a55157bbcb0af6b063491c8be0f3dbd8dc44290b3b09d3ec978b5c07"],
  "review-1-p1-s1-round1.json high": ["7c943d8032a7a3d10280a995644bed0d1c7d55b3f83bfbfd5256d46fa9de9de7", "f1df086749389e1adcbe0fa5de24207178b27184ec06b1a94fb53023d2b2299e"],
  "review-1-p1-s2-round1.json high": ["0e1775951e7b58c44cb29c11f3f00bca22547620055bdc93cda8d7409283c155", "a797e6b53adb377a8e884bb48b66dc21e7bf94ac62e760995c1dcffdfd9f7c2c"],
  "review-1-p1-s3-round1.json high": ["139c0607ec635fdebf0113ba950caebcd3d14981c5d42d170b335581013199a1", "8feb428f6e45e38975e5cd046b861c8eb32dfe23cb1f2e6a5fe06f55b1d57c5a"],
  "review-1-p1-s4-round1.json high": ["e9fb7f5faeeb5c41749c696a2fc8dc13529274daea5f7556d49dd9ffcde91475", "7e6c9ec7b52eaee33cf1885a92c4b380a7c67b62c7f1738ab0a6025871326353"],
  "review-1-p1-s5-round1.json high": ["4451b3eead8812998c5c3e6e4c06711fda77268dff0d7a5e743e294d63a98cbd", "8ef6b22ec9e5ce9a9243650492e235b6b71b900e40954f046f9ef33651afa07b"],
  "analyze-1-all-round1.json low": ["c074930a6c9695c63195cad63f5328019f1ef70ae35273f391c1f33e1ff909ff", "59b4c76e9925a9b5e8c426c8aaefac758f1813f8f07c14dc1e1a63beb92521b3"],
  "analyze-1-p1-round1.json low": ["c5e4bc82f130fc2d4efb88e0d0b98ffe2fc2e83635b4f22343f83a98f94041b1", "00839fd2d18a98038ed902549e7c53b0f2a25512b07fe4375a734a2bd7d55c81"],
  "apply_review-1-p1-s1-round1.json low": ["25009a8d10e245f0a3b4a0cf5b7198aec6a072e3e55f96f163423bf78f164494", "fe46faa0bf5307f4d9717a1dac5160969bbfa4c344e983214aa36376eae644c9"],
  "apply_review-1-p1-s2-round1.json low": ["66452582697d642227490f4da090eec6555a011bae114cee3ad2b840d7c58327", "060a391da50b164de2081da9beccdc263ca0979f3a81bdd268f9c0d93ae566c2"],
  "extract-1-p1-s1-round1.json low": ["79a3e0394ee3bd1f39aa440b085902a6c1938473fdb566bc2042c0f3c5cd2f2c", "4b7edcee19124e71ac9dcab61fecf4072f92198627fa7ddfbd176fe2642710a0"],
  "extract-1-p1-s2-round1.json low": ["a87a5e85d9209529ae239b19ffb14cd1ea3e62de75435d87d9e549dd026c8763", "afb65c859a7d93929416137bbe1374ab84937804a17b247f77e855fcc4b6e493"],
  "extract-1-p1-s3-round1.json low": ["788f824cc975de65c713035c1c7574de0f0e5ddcac16847a5bb9f22a636c6cba", "229365a63fb865a9a3a7575cfa6dc0d064334dddfa7c9108085801a78e5f24d0"],
  "extract-1-p1-s4-round1.json low": ["7e528f9d490286d6ceeaf4b64bd0dd8aab228df49dccc4f5feacacbe4906a316", "1b48101d543ab72d152bf8250b32a375b7986779e857e4f83253384dc3343955"],
  "extract-1-p1-s5-round1.json low": ["87a6ab145d0cca2104becb94770efba4e257badf8da656dae5f00ab75ba44c41", "40ec59e285fcd0afa7c2e4f9930884cb745ca0cbabc018788910305b0eba4994"],
  "layout-1-p1-round1.json low": ["677dae5ae4cd299c603a07be315cc61ce85618f60fecf7b6fe6b37eb97274ebf", "79011567cf38a1fa85f0a8939b05ce607f59d9c3bcd140b8ded6b97bed35c8ed"],
  "layout-1-p1-s1-round1.json low": ["590e5d1cc1ac8fb6ddcdfe0636d2e5bfdcddad2436a9a77ac7df36d6487a0b1d", "925c4abce5487cd0b3faea82e9786d66cc5258ac0808cfa4829c5203a5376886"],
  "layout-1-p1-s2-round1.json low": ["f260cc4caee381a0da651d73e746dcca2eb749cb65bed15e857adbf16423ed19", "462e45631f169377b3dd0661375703c4e0746c388fd226e215dd065ab1569c8f"],
  "layout-1-p1-s3-round1.json low": ["fe09eeccd9a41363f61bc43df5e3d78008484089f8f477ffe8d02db013785e2e", "a2aec2687f0cbca4cd1df8b27a9d4be0eb84354c14d161ed0524bb7afd54e1b6"],
  "layout-1-p1-s4-round1.json low": ["e39d5f9bcbbc480d975b9621f1d624607fea435f96fbda67fbcb6e3b34d68899", "84ed927bf7c048d551952ba756661d4f176a975d291b9a33e68e01e9fa7022cb"],
  "layout-1-p1-s4-round2.json low": ["31fa3a6bfc0975450445346f2342d063b0f49ea5525e832bfcec3a658f5326b2", "28289aa66d18e5fa4098f95895f399e635bc4ed5f4f1932f91202f8d6a22ae64"],
  "layout-1-p1-s5-round1.json low": ["450ce04e30c35bc377bc8c09af4b0ce28173ae52c46b80328ecea99b86ed4d92", "793addf8c1db0ea23d16af92953aa468761d85738e7518f16c201fc39451ba5d"],
  "layout-1-p1-s5-round2.json low": ["5d44e5d29636c83eb0afe9186820b2ac3ca5910b0ef14d43ba56230913342e05", "1f0a7913a55157bbcb0af6b063491c8be0f3dbd8dc44290b3b09d3ec978b5c07"],
  "review-1-p1-s1-round1.json low": ["144fda2cd7682c939c6a3f41bb53c3cc572433fb054c9ab06b8a08ca9ce296e4", "f1df086749389e1adcbe0fa5de24207178b27184ec06b1a94fb53023d2b2299e"],
  "review-1-p1-s2-round1.json low": ["c84bae355c99889df26771156761d2681c2d29b4c0e843b3d9c1b6574cc52f84", "a797e6b53adb377a8e884bb48b66dc21e7bf94ac62e760995c1dcffdfd9f7c2c"],
  "review-1-p1-s3-round1.json low": ["2c10167371de289ee10a4fa3fe06a58c30e49fc33b8fb4486efdf68f12ee5bdb", "8feb428f6e45e38975e5cd046b861c8eb32dfe23cb1f2e6a5fe06f55b1d57c5a"],
  "review-1-p1-s4-round1.json low": ["6c9e8683f6bc30fc7cda62c3d48a483645550fe4efa1a0a50710a6a7e9ac86da", "7e6c9ec7b52eaee33cf1885a92c4b380a7c67b62c7f1738ab0a6025871326353"],
  "review-1-p1-s5-round1.json low": ["49cf570f1e611d1f12f1a29eaefe9ae17bfbdfa90f6be583df5694ea3a4194db", "8ef6b22ec9e5ce9a9243650492e235b6b71b900e40954f046f9ef33651afa07b"],
};

test("the fixture's requests have the request keys and recorded hashes they had", async () => {
  const dir = join(import.meta.dirname, "../../../fixtures/replay/fake/requests");
  const got: Record<string, [string, string]> = {};
  for (const effort of ["high", "low"]) {
    const pdf = new TextEncoder().encode(`a pdf for the snapshots, ${effort}`);
    const project = (await (await createProject(env, pdf)).json()) as { id: string };
    const config = (await (
      await send("/api/model-configs", { provider: "fake-dev", modelString: "fake-model", family: "fake", effort, pricing: { kind: "free" } })
    ).json()) as { id: string };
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
    for (const file of readdirSync(dir).sort()) {
      const request = withImages(JSON.parse(readFileSync(join(dir, file), "utf8")));
      const response = await send(`/api/projects/${project.id}/stages/${stages[1].id}/llm`, { request, item: "p1", round: 1 });
      await response.text();
      const row = await env.DB.prepare("SELECT request_key, request_sha256 FROM llm_calls ORDER BY started_at DESC, rowid DESC LIMIT 1").first<{ request_key: string; request_sha256: string }>();
      got[`${file} ${effort}`] = [row!.request_key, row!.request_sha256];
    }
  }
  assert.deepEqual(got, EXPECTED);
});
