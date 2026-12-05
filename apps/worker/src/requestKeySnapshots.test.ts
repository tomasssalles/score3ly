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
// every request.
const EXPECTED: Record<string, [string, string]> = {
  "analyze-1-all-round1.json high": ["65cc0d14fad84aadb2dda73967b3cb1d188c92b656fcfc0f72014fd037ee2531", "05e8ee89dd61342d00f7973ed5de8e8ecb80c703d726bb9749cdaffc2736070f"],
  "analyze-1-p1-round1.json high": ["0369a8c8932541f46fd2dc686d1944db10fa4d2a9bd43464a6cce3792568cae0", "5b025b6357e7086a877ac4f0888d15014d5f53e4b29dcb507bdfcec2244a76d6"],
  "apply_review-1-p1-s1-round1.json high": ["182d68562d816b6d0129b55b5ce45b64b60e83c0f99b847443b78fe6a8d2178c", "d36d406bfd0aef7f9095ff39a895bf9d2a75c55c3840d567b5a6f574ad442269"],
  "apply_review-1-p1-s2-round1.json high": ["5a3daff83ff430369740e27b0440b2123b22f3ac0191f93d5705ca7694b21d47", "c79fe8661db4524c2d0f3cc3b54fcd9a178b587a07fb8acf4cd4ecdbe78f6e58"],
  "extract-1-p1-s1-round1.json high": ["62bf0c9b218549a0018918d57696aec4970b6bd04dfc015d25539706e0bfbe91", "c326ce080555e62a9491345df6cf607a504ab833ef5e6bc18c261034bf3b323b"],
  "extract-1-p1-s2-round1.json high": ["f8411030328a52590909898b96cd1f9aa57553eb63783878701c1ca9f7888323", "53f8624d5e7974efcb97a8bed503eb6df277c447ebe1d03e1873dce89703e7c1"],
  "extract-1-p1-s3-round1.json high": ["09f0bcbc073363f41c8b9e020be0ab63a5e232e47010595c015cc38bf7249a66", "7c72ec8a4e23e85ea3eedc6a6044bc3ab8e3a83762e6b3b2a35ce2d595281b76"],
  "extract-1-p1-s4-round1.json high": ["0dc761bc22588f4127b61d1f1b58844b6f19400f302271bd06b96f7ae0a7616a", "17dd29e0cdc07cfe5c11db27a4888f0a8724599d47324413ff255f5a21faa0ec"],
  "extract-1-p1-s5-round1.json high": ["7f830086513ab5ab02746f3bc53165381b95d0e6d4b3c87f368011c2d93f476a", "40ec59e285fcd0afa7c2e4f9930884cb745ca0cbabc018788910305b0eba4994"],
  "layout-1-p1-round1.json high": ["d74bc7a66af7dd1dfd0bbdfc1f447a14c32df03fa3e2ea740ae8a80617faf0ff", "79011567cf38a1fa85f0a8939b05ce607f59d9c3bcd140b8ded6b97bed35c8ed"],
  "layout-1-p1-s1-round1.json high": ["3bfd291db38c054c99f77a79fcab132cc89b075ddd243b6f82b889d6f00233c4", "c7c9edf8f62bb162f538f013dbc81ce4369333c70290d40dd5626a40362dce38"],
  "layout-1-p1-s2-round1.json high": ["70726f785fa5f766a0b3b0eb684cd9d2ef182d45ed5187962acedecaa949dcdb", "ad36d4d0c70d3d900239c7cbf24194a6c795aac6a692df33571ae072f56a3c49"],
  "layout-1-p1-s3-round1.json high": ["c2248f985f751f572310b2e7566341cbbfa084228662259547c087335492efcb", "6ae5c18f7a2f49c0c3a62a37504f74a86342abe880402063f1639f071ebc9526"],
  "layout-1-p1-s4-round1.json high": ["567aa88bf1ec91ed59829289325ffceb8b08981ce0947429fc361c67d62f768f", "84ed927bf7c048d551952ba756661d4f176a975d291b9a33e68e01e9fa7022cb"],
  "layout-1-p1-s4-round2.json high": ["c6cc5497dc05930c3697f938bb9e6794f4fcef57b5b141fc4fcc6e1fedf8bc22", "28289aa66d18e5fa4098f95895f399e635bc4ed5f4f1932f91202f8d6a22ae64"],
  "layout-1-p1-s5-round1.json high": ["101da27b09c1a24e48b4b4b8bca90555b9d363ccc57bee7f6ac7b9aa791b8c47", "793addf8c1db0ea23d16af92953aa468761d85738e7518f16c201fc39451ba5d"],
  "layout-1-p1-s5-round2.json high": ["bf1be09f5c3b37ac3bdbc4b26b5b5d115ae7e22416c1b3fbca01d93c5d2f9a79", "1f0a7913a55157bbcb0af6b063491c8be0f3dbd8dc44290b3b09d3ec978b5c07"],
  "review-1-p1-s1-round1.json high": ["c1493cb472070d404df3de45c76801b74ed943ab64078e5bfcebc6914de6257e", "359a1cb9153807dc885f3284001ab2c52fa6acd720f741841c593791664496a6"],
  "review-1-p1-s2-round1.json high": ["e0becab45c9aab95ae6cee55bc6c914219799aeb55c5c6921f569878e1b91741", "db83f0a3e93c17334d05747e6b23bd9642ea49f6cbf905bc06be7e00863eca0c"],
  "review-1-p1-s3-round1.json high": ["dad67d238b4b4bd0d571cefe7bf58f1e71546d735c3dac6973d6a73cfd3aece1", "9c9bb576fd00a28d2bc4a75ab3c903db5d38ba5a0d7010340b0689f2e23e46a9"],
  "review-1-p1-s4-round1.json high": ["d1f9cee63f59d99381f87981b33266104b912da0cfabc48ce16e3e8058e6c5f7", "663704596fa5e4405b041eb7103b9b1fa9e094b985bbf5be8870252edabd80ed"],
  "review-1-p1-s5-round1.json high": ["4451b3eead8812998c5c3e6e4c06711fda77268dff0d7a5e743e294d63a98cbd", "8ef6b22ec9e5ce9a9243650492e235b6b71b900e40954f046f9ef33651afa07b"],
  "analyze-1-all-round1.json low": ["6ac21c0de451175973a9f960a4381cced0f746605b41363dd7d89f3dbf577a8f", "05e8ee89dd61342d00f7973ed5de8e8ecb80c703d726bb9749cdaffc2736070f"],
  "analyze-1-p1-round1.json low": ["2753ce3b9a903e600d9d2f00a6049c6da4bd5fb5ae0b0593eda9ddbd30ee1f22", "5b025b6357e7086a877ac4f0888d15014d5f53e4b29dcb507bdfcec2244a76d6"],
  "apply_review-1-p1-s1-round1.json low": ["c152666a1461b81d28d7e223edb6148bfc622f090352cfb4918f6b5aabebe8b4", "d36d406bfd0aef7f9095ff39a895bf9d2a75c55c3840d567b5a6f574ad442269"],
  "apply_review-1-p1-s2-round1.json low": ["c9ed0760b68066099c9978c133cf8ae407016f9209266f8c3695747e7d3a8b0c", "c79fe8661db4524c2d0f3cc3b54fcd9a178b587a07fb8acf4cd4ecdbe78f6e58"],
  "extract-1-p1-s1-round1.json low": ["318d48511a0ea5aafbb18b4cfe962086eadaec53018763da71c66fade222e376", "c326ce080555e62a9491345df6cf607a504ab833ef5e6bc18c261034bf3b323b"],
  "extract-1-p1-s2-round1.json low": ["5bbdbb23883b3af0922fcf14a61bce36fef5ffa69003d388b6b863cff93d6b5c", "53f8624d5e7974efcb97a8bed503eb6df277c447ebe1d03e1873dce89703e7c1"],
  "extract-1-p1-s3-round1.json low": ["74867751a3b6a52917feb53b011708c2484aca195df0d89b4b3b72bc23944030", "7c72ec8a4e23e85ea3eedc6a6044bc3ab8e3a83762e6b3b2a35ce2d595281b76"],
  "extract-1-p1-s4-round1.json low": ["9be843cac83c1b87b0425d026cf969b8e1e4acc57da83c51059ea9f37ed4538d", "17dd29e0cdc07cfe5c11db27a4888f0a8724599d47324413ff255f5a21faa0ec"],
  "extract-1-p1-s5-round1.json low": ["87a6ab145d0cca2104becb94770efba4e257badf8da656dae5f00ab75ba44c41", "40ec59e285fcd0afa7c2e4f9930884cb745ca0cbabc018788910305b0eba4994"],
  "layout-1-p1-round1.json low": ["677dae5ae4cd299c603a07be315cc61ce85618f60fecf7b6fe6b37eb97274ebf", "79011567cf38a1fa85f0a8939b05ce607f59d9c3bcd140b8ded6b97bed35c8ed"],
  "layout-1-p1-s1-round1.json low": ["8a02eeb4a6ff2e926b39d03134eaec2c3ec98851b575b7ad594f354e85040267", "c7c9edf8f62bb162f538f013dbc81ce4369333c70290d40dd5626a40362dce38"],
  "layout-1-p1-s2-round1.json low": ["aeba069c1f4f81d085fe116b4934bf93ee6d5968940c3498b4bff254631c297f", "ad36d4d0c70d3d900239c7cbf24194a6c795aac6a692df33571ae072f56a3c49"],
  "layout-1-p1-s3-round1.json low": ["8406d2dec7c04acd3671041bbf572d3915182fcdce11d33bb4454072dd052c8c", "6ae5c18f7a2f49c0c3a62a37504f74a86342abe880402063f1639f071ebc9526"],
  "layout-1-p1-s4-round1.json low": ["e39d5f9bcbbc480d975b9621f1d624607fea435f96fbda67fbcb6e3b34d68899", "84ed927bf7c048d551952ba756661d4f176a975d291b9a33e68e01e9fa7022cb"],
  "layout-1-p1-s4-round2.json low": ["31fa3a6bfc0975450445346f2342d063b0f49ea5525e832bfcec3a658f5326b2", "28289aa66d18e5fa4098f95895f399e635bc4ed5f4f1932f91202f8d6a22ae64"],
  "layout-1-p1-s5-round1.json low": ["450ce04e30c35bc377bc8c09af4b0ce28173ae52c46b80328ecea99b86ed4d92", "793addf8c1db0ea23d16af92953aa468761d85738e7518f16c201fc39451ba5d"],
  "layout-1-p1-s5-round2.json low": ["5d44e5d29636c83eb0afe9186820b2ac3ca5910b0ef14d43ba56230913342e05", "1f0a7913a55157bbcb0af6b063491c8be0f3dbd8dc44290b3b09d3ec978b5c07"],
  "review-1-p1-s1-round1.json low": ["37efc2f4b0124d9c368ea17ece146cc21242910f92378e344e707e832df85b59", "359a1cb9153807dc885f3284001ab2c52fa6acd720f741841c593791664496a6"],
  "review-1-p1-s2-round1.json low": ["e89dc2cc76bbc9406d423e5ff052e087dbb2726ca1a3d6ed39953f2c51ef6305", "db83f0a3e93c17334d05747e6b23bd9642ea49f6cbf905bc06be7e00863eca0c"],
  "review-1-p1-s3-round1.json low": ["8faa84ed319272bd62d2cdbbd93968ebbfe89e8244280573ead580d09787fc6d", "9c9bb576fd00a28d2bc4a75ab3c903db5d38ba5a0d7010340b0689f2e23e46a9"],
  "review-1-p1-s4-round1.json low": ["498ce480ef4a2f9b01abf62af2e144fbf324f6bbda41de83f82b0f1af7e5fc0c", "663704596fa5e4405b041eb7103b9b1fa9e094b985bbf5be8870252edabd80ed"],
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
