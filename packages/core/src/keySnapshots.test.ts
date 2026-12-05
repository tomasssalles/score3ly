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
// fixture for the two-phase `layout` (version 4): its page's systems and crops differ, so every request did.
const REQUESTS: [string, string][] = [
  ["analyze-1-all-round1.json", "429694b71e5d0be94a5833bcaac4759dc338167c20fdc6106585680881a804ec"],
  ["analyze-1-p1-round1.json", "c6f2adeab0141d224d2b9697c0e04695fb5e655b367de74534a0ba953864baec"],
  ["apply_review-1-p1-s1-round1.json", "a9b1ae700e40aaa7ca2d17a89bdc58a1560c31806a1dae2060a8dc42b1eb2455"],
  ["apply_review-1-p1-s2-round1.json", "d4854043c6cb9a418f5bd1d33dd8b93c63c15e172091f2635c1f1968a21a463d"],
  ["extract-1-p1-s1-round1.json", "c0153b561d9d204aff244e4fbeaf7b0f1d53c395b3e4f80dca70aad2b0dc8b49"],
  ["extract-1-p1-s2-round1.json", "b044259ff50f3f51bb1594ffe920cada2868b3a02a1b76cbba86301d33768cb7"],
  ["extract-1-p1-s3-round1.json", "9c2fc1a8b608a44080fc87327d525251e2d445a143adfe267bc68f4aaea1d283"],
  ["extract-1-p1-s4-round1.json", "21ffbe179c16863433e8781f22864bc05001391e25156258283b2f6ee6edbd4c"],
  ["extract-1-p1-s5-round1.json", "5fbd4567569f1ef9a601912c42149ddf49578ab7cc0b88f212b9ddde69566c91"],
  ["layout-1-p1-round1.json", "6322f061b83ff0f2a0bd960330f3aa10795ecf72b3a5bc8fc021ed3562e2ad88"],
  ["layout-1-p1-s1-round1.json", "ddeaffa7ac61aedfb24a6547fba5381947174f6aa48345a1707ff977989b726d"],
  ["layout-1-p1-s2-round1.json", "e93f57d7501ebcf6674f5958a51a291d55960ad9359f799dc51964dce81c5111"],
  ["layout-1-p1-s3-round1.json", "eb0e93d50e6d5d4c464942413e39d5668a9c4606de669a8fad97dd3092d70de8"],
  ["layout-1-p1-s4-round1.json", "81de39565ed2c636e3b059b2637293417b076fdbf01dab1ec76173babb621fb7"],
  ["layout-1-p1-s4-round2.json", "b46b7eaddb58e622847e23bf6f88fc5af930de996ce0a9fab56c15a41ffcf7b5"],
  ["layout-1-p1-s5-round1.json", "e0f641d28d7c7c0bf4e86bc53eb5c0bf7324a6845e5ddc93e1b3ad1d1cea3db7"],
  ["layout-1-p1-s5-round2.json", "84d5ee0cc350632639de831b73306ac3adc814eb67fc003514b3e0a7dc43ba8f"],
  ["review-1-p1-s1-round1.json", "c3a8c4b7a3b0202e559936860ef52f270a114410680351f176359b7226cda9a7"],
  ["review-1-p1-s2-round1.json", "bfd92a9dd09de0f2af2c19f0f0595c2398bff89a36fd58b67e999cea1c27df69"],
  ["review-1-p1-s3-round1.json", "f0de30aae670ec2b9120930563b509fe119a4764714689b38f5867660d17b219"],
  ["review-1-p1-s4-round1.json", "48ff6aa3e96f72da1ec113011e529f26c702b8cbdd9ad4ba244b2a6e580b3023"],
  ["review-1-p1-s5-round1.json", "79c3a27afaff49f68c51317553f8a0857b8eccff1c4207a3ba9400bc0b7657d9"],
];

test("the replay fixture's requests have the keys they had", async () => {
  const dir = join(import.meta.dirname, "../../../fixtures/replay/fake/requests");
  assert.deepEqual(readdirSync(dir).sort(), REQUESTS.map(([file]) => file));
  for (const [file, key] of REQUESTS) assert.equal(await keyOf(JSON.parse(readFileSync(join(dir, file), "utf8"))), key, file);
});
