# Patches to this fixture

`bach_cello_suite_I_prelude-opus_5_5.s3l` is the project owner's run of the Cello Suite's Prelude (one page,
`testset/bach_cello_suite_I_prelude_leipzig.orig.pdf`) with Claude Opus 5.5, on Anthropic's API and OpenRouter, with a
`fix_layout` and a human review. It was exported on 2026-12-02 (commit `7e3fda4`); its stages ran on 2026-11-10
(`layout` to the first `apply_review`) and 2026-11-19 (the human review to `engrave`), before the code review changed
the stored format. It was then patched by hand so that it replays with the current code (docs/overview.md §12,
"Fixtures of real projects"). Everything else in it is as recorded: the models' answers (but the one in patch 3), the
layout as fixed by hand, the human review's answers.

Each patch is one commit; the ids are the rows' in `project.json`.

1. **Stored choices and applications name their step** (`b846526`). Since `5da579d` (2026-11-15, "Who chose") a
   stored choice or application names only its step (`"by": "review"`), never the stage's id. 30 `"by"` fields held
   a stage id, in 13 content files (one `review` output, the first `apply_review`'s extractions): each replaced by
   the stage's step.
2. **Issues 9 and 14 stored with the systems their boxes are on** (`8f6924c`). Since `ce412f2` (2026-11-19, the code
   review's batch 29, B4) a box is on the systems whose tight boxes it overlaps, their crops with margins only when it
   overlaps none. In the first `apply_review`'s extractions, issue 9 moved from system 5 to system 6 and issue 14 from
   system 9 to system 10, unchanged, in id order (confirmed by the project owner).
3. **The second `apply_review`'s answers for systems 9 and 10 merged into one, at system 10** (`0de95a2`). With issue
   14 beginning on system 10, the current code makes one call there for issues 13 and 14, where the recording had a
   call at system 9 (window 9–10, issue 14) and one at system 10 (issue 13). **A model's answer changed:** the answer
   of call `788eae3c-cec8-4dd1-8d3d-b97285621df2` (system 10) now holds the six voice units of the system 9 call (all
   on system 10, voice 2 introduced with its description "upper bariolage voice (stems up)") with stretch 3, voice 1
   from the system 10 call, which wrote it on top of the other. The music is the recorded music; only how it is split
   across calls changed.
4. **Issues 9 and 14 in the second `apply_review` too** (`3c56081`). Patch 2 left issue 9 in none of the second
   `apply_review`'s extractions (its system 5 shared the first's file): issue 9 added to its system 6, issue 14 moved
   from its system 9 to its system 10.
5. **The leftovers of patch 3 removed** (`8ae2002`):
   - call `788eae3c-…`'s `raw` (OpenRouter's completion) carries the merged answer as its message content, like its
     `text`, so an answer rebuilt from `raw` is the one replayed. **`raw` is therefore not what the provider sent for
     this call;** its usage and cost are. Stored as canonical JSON, like every other response.
   - the system 9 call (`0a20e23f-0f44-44f1-82ac-a5ebc4cd7eb4`) and its output (`96e5e819-e990-4ddf-b65f-cf6d58e7a54a`,
     with its 18 `output_inputs` rows) removed, with their request, response and output content: the current code makes
     no call there.
   - system 10's call output (`2a6af1ce-5881-4352-84d6-a1ffec8cdbac`) is what the current code writes for the merged
     call (issues 13 and 14 applied).

After patch 5 the replay runs every stage to done and keeps `fix_layout` and the human review; the second
`apply_review`'s stored extractions are byte for byte what the replay writes, and their music and the MEI are the
recording's. `scripts/replayFixtures.test.ts` checks that every recorded answer is what its adapter reads from its
`raw`.
