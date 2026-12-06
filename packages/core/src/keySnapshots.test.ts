// Snapshots of canonical JSON and keys (docs/overview.md §5.2), taken before the code review's batch 7 moved and
// fixed the key code: every key of valid JSON must stay byte-identical, or every stage and request key changes (and
// every LLM call is paid again). Only a change that means to change keys (the paid release) may update them.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { canonicalJson, keyOf } from "./keys.ts";

const VALUES: unknown[] = [
  null, true, false, 0, -0, 1, -1.5, 0.1 + 0.2, 1e21, 1e-7, 123456789012345680000, Number.MAX_SAFE_INTEGER, NaN, Infinity,
  "", "plain", "quote \" backslash \\ slash / tab \t newline \n nul \u0000 \u001f", "é ü 中 🎵 \u2028\u2029", "\ud800",
  [], {}, [[], {}], { "": 1, a: { "": [] } },
  { b: 1, a: 2, B: 3, A: 4, "10": 5, "9": 6, é: 7, e: 8, "a b": 9, _: 10, "-": 11 },
  { nested: [{ z: [3, 2, 1], y: { x: null } }, "s", 4.25, false], skipped: undefined },
  { date: "2026-11-17T00:00:00.000Z", text: "Allegro con brio", numbers: [0.333333, 0.5, 1 / 3] },
];

// Each value's canonical JSON and key, in the same order.
const EXPECTED: [string, string][] = [
  ["null", "74234e98afe7498fb5daf1f36ac2d78acc339464f950703b8c019892f982b90b"],
  ["true", "b5bea41b6c623f7c09f1bf24dcae58ebab3c0cdd90ad966bc43a45b44867e12b"],
  ["false", "fcbcf165908dd18a9e49f7ff27810176db8e9f63b4352213741664245224f8aa"],
  ["0", "5feceb66ffc86f38d952786c6d696c79c2dbc239dd4e91b46729d73a27fb57e9"],
  ["0", "5feceb66ffc86f38d952786c6d696c79c2dbc239dd4e91b46729d73a27fb57e9"],
  ["1", "6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b"],
  ["-1.5", "37c2b212b94e5372b33df924ea2a91182d90c237d0bf942c1768e794ebef2376"],
  ["0.30000000000000004", "06bad31060c1212ae832de4c031f7b31e3b48aed57858294478cb19450cf34ca"],
  ["1e+21", "241c4643fa70b1dcde1205b71be4e3bebb17e9f880c8e1a33d0ead6c27271d3c"],
  ["1e-7", "5b33e02f2c5103a05d32f6ba9cb058294452bfbf393967f68bb30c1bdcbbab22"],
  ["123456789012345680000", "725abf175290195635e55a971cf88e02a46d6d56e964ec2d8bc47614b9559062"],
  ["9007199254740991", "f40b423c2dd95ff2b2f027e22208f438cf7242862e5e746860e697308c9add26"],
  ["null", "74234e98afe7498fb5daf1f36ac2d78acc339464f950703b8c019892f982b90b"],
  ["null", "74234e98afe7498fb5daf1f36ac2d78acc339464f950703b8c019892f982b90b"],
  ["\"\"", "12ae32cb1ec02d01eda3581b127c1fee3b0dc53572ed6baf239721a03d82e126"],
  ["\"plain\"", "945603a8f587786b463c3f94fce115c0fae88fac2728cc96ddf5981cf7f61741"],
  ["\"quote \\\" backslash \\\\ slash / tab \\t newline \\n nul \\u0000 \\u001f\"", "22a47b5aa8f03bb6c608ab64c20a6a21c14657ed6f6abfe05407ed6f4f33b014"],
  ["\"é ü 中 🎵   \"", "8ebf14df1994e29953bc2e95358fdfd88b2012c8f62ad1290cd83b900d316a46"],
  ["\"\\ud800\"", "8c0c59dd0d275aadcd462a5fe12eb352cbdfeaf961eae4f85a4660521df7d2f5"],
  ["[]", "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945"],
  ["{}", "44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a"],
  ["[[],{}]", "5eed25f9aa1c68139fe47d7ea93769c16d4ddd46c01693921e0b40d9aaa39beb"],
  ["{\"\":1,\"a\":{\"\":[]}}", "31b58c7468d6de799597fcc09a291e4300cb1a21fdce48287753303c3b7515b7"],
  ["{\"-\":11,\"10\":5,\"9\":6,\"A\":4,\"B\":3,\"_\":10,\"a\":2,\"a b\":9,\"b\":1,\"e\":8,\"é\":7}", "1992f39666b7bf5013c7e52194598ef95c5d6d545d7f34bc476b3b8cb80a1386"],
  ["{\"nested\":[{\"y\":{\"x\":null},\"z\":[3,2,1]},\"s\",4.25,false]}", "fc2decd52aa1dc3e43005d939e848029a653fb0dd0c9e31173538e98dcfbf42b"],
  ["{\"date\":\"2026-11-17T00:00:00.000Z\",\"numbers\":[0.333333,0.5,0.3333333333333333],\"text\":\"Allegro con brio\"}", "4f81507da779d14c8bb7141d3cc8cf410234048956b5d9232c506fd3f091af0c"],
];

test("canonical JSON and keys of valid JSON of every kind are as they were", async () => {
  assert.equal(VALUES.length, EXPECTED.length);
  for (const [i, value] of VALUES.entries()) {
    assert.equal(canonicalJson(value), EXPECTED[i][0], `value ${i}`);
    assert.equal(await keyOf(value), EXPECTED[i][1], `value ${i}`);
  }
});

// The replay fixture's requests (fixtures/replay/fake/requests: built by the app's prompts, schemas and stages), keyed.
// Changed once on purpose by the paid release (batch 33): the requests name their images by new recipe keys, and
// nothing else in them changed. Changed once more by batch 34 (the prompts): the 16 requests of analyze, extract, review
// and apply_review (their texts, schemas and issues, each diff read); layout's two unchanged. Made again with the fake
// fixture for the two-phase `layout` (version 4): its page's systems and crops differ, so every request did. Made
// again for detection version 2 (braces inside code's proposed box): systems 1–3's boxes start further left, so every
// request changed but layout's of the page and of systems 4 and 5, and extract's of system 5. Made again for the band
// colour presets (layout's prompt version 2): the default magenta lighter, and named in layout's instructions, so
// layout's 8 requests changed (their texts and drawings' recipe keys) and nothing else.
// Made again for the model's severely skewed in layout's phase 1 (prompt version 3): its request of the page changed
// (instructions and schema), nothing else.
const REQUESTS: [string, string][] = [
  ["analyze-1-all-round1.json", "aa3a550b9d9f8879a01387f1492010c5f0b037130fc10ee2cce1c1930d80d1c4"],
  ["analyze-1-p1-round1.json", "75d66b8bce3da8544cd26070d57104eac018db0fe96a711b5cf023d634308e21"],
  ["apply_review-1-p1-s1-round1.json", "5c6610414a84de915b0c8c42bf761a698ebd98bdd9a03f0f7bac06f6f7bb12d1"],
  ["apply_review-1-p1-s2-round1.json", "03eff9bfbb33d2f8eab588226cb7be181497ce14517e097a1129d5643eace9ba"],
  ["extract-1-p1-s1-round1.json", "1a355b696ec39e16e8fc5cb0a3234ddf384322bb7676e882fa1adfd877801cbd"],
  ["extract-1-p1-s2-round1.json", "b9165f0ec8cb49f1ccf6ad091e90c1b24ff8338d911ac8549f1ad632e7b02633"],
  ["extract-1-p1-s3-round1.json", "f3dfb5ca5810ecea5b2bda1617001b16ce9a271e2496b45b2ef583a179182271"],
  ["extract-1-p1-s4-round1.json", "91ef6615dd4a82ce1de46dc523044315b1dde350fac89a5cd5aab218f312ab65"],
  ["extract-1-p1-s5-round1.json", "5fbd4567569f1ef9a601912c42149ddf49578ab7cc0b88f212b9ddde69566c91"],
  ["layout-1-p1-round1.json", "a09d9626bd155d8afcaeed1f593b5254bc4200b655d86cac891068e07ccb801b"],
  ["layout-1-p1-s1-round1.json", "88a62a24c621993f0483029286a0e86b35664f74c5f8a4ee377f9cf4450b0207"],
  ["layout-1-p1-s2-round1.json", "abd29861496cbbe7c682711bf564fa3e8ae3c9431d52b1d8c70be93d5ac80293"],
  ["layout-1-p1-s3-round1.json", "b2213f21f17d7974749cdcf993e7d2db8edb2138367d9f60ba0517553faa1f16"],
  ["layout-1-p1-s4-round1.json", "2a78a5ec55bd9d92380ddfc5b29d13ebc8b2b874d939c01a58eb9f6daafc9911"],
  ["layout-1-p1-s4-round2.json", "37545e46cf5c5010bcf08cfec15862ac61a6fa032d3c673716353af697d048d7"],
  ["layout-1-p1-s5-round1.json", "e04aa357ff94b3fe35426b467dfaf819908ae5553b3d21ef48f2f916ba092d14"],
  ["layout-1-p1-s5-round2.json", "5f49f863b35d9cf78855abe21f68c7a3ab9ad9b78325b58f972b1c0fcb0b747a"],
  ["review-1-p1-s1-round1.json", "1261aae0e52345d9cc809c9a91c8b12a11f5ae35ee504683c286cc01e21c88f4"],
  ["review-1-p1-s2-round1.json", "c3535383f823ee6dd04fde9f7ceede3e7bfb4612ac17b0cc887f08860d0e4a4b"],
  ["review-1-p1-s3-round1.json", "a40e9d46a03a993864c4fa044dcb7b6f705a1e40221aacd36623be22b0565ce1"],
  ["review-1-p1-s4-round1.json", "da37ba3e6c2808c2947eefa25e269b1e0d1ba3eb0bcbb6db2c6073903b5fc7e2"],
  ["review-1-p1-s5-round1.json", "79c3a27afaff49f68c51317553f8a0857b8eccff1c4207a3ba9400bc0b7657d9"],
];

test("the replay fixture's requests have the keys they had", async () => {
  const dir = join(import.meta.dirname, "../../../fixtures/replay/fake/requests");
  assert.deepEqual(readdirSync(dir).sort(), REQUESTS.map(([file]) => file));
  for (const [file, key] of REQUESTS) assert.equal(await keyOf(JSON.parse(readFileSync(join(dir, file), "utf8"))), key, file);
});
