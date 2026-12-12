# Tasks

Everything that is still to do about score3ly is a task, and every task is in this file: features, decisions to make, bugs, tests to run by hand, research, far-future ideas.

**How the list works:**
- **Just tasks.** No sections, no subtasks, no numbers, no checkboxes. The order means nothing; tags say what matters when.
- **A done task is deleted.** Whatever it decided goes into the docs file that covers its topic (`docs/overview.md` or one in `docs/`). Progress at the highest level is tracked in `docs/overview.md`'s checklist of the first release (§16), whose items stay when done.
- **A large task broken down** is replaced by the smaller ones, or loses the parts they take over. Some overlap between tasks is fine.
- **A task collects its notes:** what was found out, discussed and decided about how to do it, so that it becomes easy to do. A decision that holds beyond the task also goes into the docs file that covers its topic.
- **Tasks overlap with the rest of the docs,** which say what is intended; a task says what is left to do about it. § numbers in this file are `docs/overview.md`'s sections.
- **The contents** (above the tasks) list every task by its name, linked: a task added, renamed or deleted is added, renamed or deleted there too.
- **The form:** each task is a `###` heading with its short name, under the one `## The tasks` below. The first line is its tags (left out when it has none), then, after a blank line so that they render apart, its text. The text may use lists, quotes, code blocks and the like, but no headings: a list in a task is notes, not subtasks.

**Tags** (written as `` `#optional` `` on a task's first line, so that `grep "#optional"` finds them; a task may have none or several):
- `#optional`: not decided yet whether it should ever be done.
- `#next`: what is being worked on now, or comes next.
- `#next-release`: part of the next release.
- `#nice-to-have`: decided to be worth doing, but small gain.
- `#bug`: something that is wrong.
- `#security`
- `#style`: looks, wording, polish.
- `#decision`: something to decide before or instead of building it, usually in a discussion.
- `#research`: something to look up first (documentation, prices, other tools).
- `#owner`: needs the project owner: their judgement, their accounts or their devices.
- `#manual-test`: trying something by hand (a browser, a phone, a platform), not writing code.
- `#experiment`: measuring something, usually on the test set with a real model, to decide on evidence.
- `#format`: something the lens or the MEI can't express yet (`docs/notation.md`, "Issues": format issues show what is missing).
- `#docs`: documentation for users or developers.
- `#date`: due on or after a day, which its name starts with (`### 2026-12-01: …`), so that `grep "#date"` and the names say what comes up when.

## Contents

The tasks below, in the file's order.

- [Accept LilyPond's pitch names in the lens, with a warning](#accept-lilyponds-pitch-names-in-the-lens-with-a-warning)
- [British or American English in the app](#british-or-american-english-in-the-app)
- [British or American English in the prompts](#british-or-american-english-in-the-prompts)
- [Move the tasks to GitHub issues](#move-the-tasks-to-github-issues)
- [Delete the tasks file](#delete-the-tasks-file)
- [A manual test suite](#a-manual-test-suite)
- [Human review: where clarifications and issue cards are](#human-review-where-clarifications-and-issue-cards-are)
- [Clean up the codebase](#clean-up-the-codebase)
- [A guide to periodic code reviews](#a-guide-to-periodic-code-reviews)
- [Clean up the docs before the first release tag](#clean-up-the-docs-before-the-first-release-tag)
- [Run the whole manual test suite before the first release tag](#run-the-whole-manual-test-suite-before-the-first-release-tag)
- [The costs view: the order of long lists](#the-costs-view-the-order-of-long-lists)
- [The costs view: mark costs from a borrowed price](#the-costs-view-mark-costs-from-a-borrowed-price)
- [Heartbeats of manual stages being edited](#heartbeats-of-manual-stages-being-edited)
- [Rethink the Statistics page as one concept](#rethink-the-statistics-page-as-one-concept)
- [Zoom on the human review's screen](#zoom-on-the-human-reviews-screen)
- [Decide how the Transcription's boxes should look on a phone](#decide-how-the-transcriptions-boxes-should-look-on-a-phone)
- [Tags for projects](#tags-for-projects)
- [A "done" mark for projects](#a-done-mark-for-projects)
- [Check export and import on a large project](#check-export-and-import-on-a-large-project)
- [Go through the code review's items for the owner](#go-through-the-code-reviews-items-for-the-owner)
- [Make the code review's learnings into CLAUDE.md rules](#make-the-code-reviews-learnings-into-claudemd-rules)
- [Fewer provenance rows for the stages that read the whole score](#fewer-provenance-rows-for-the-stages-that-read-the-whole-score)
- [Measure the Worker's CPU time per LLM request](#measure-the-workers-cpu-time-per-llm-request)
- [Safe storage of the secrets in cadenza](#safe-storage-of-the-secrets-in-cadenza)
- [Spot-check the collected prices](#spot-check-the-collected-prices)
- [2026-12-01: Gemini 4 Argon's new prices on AI Studio](#2026-12-01-gemini-4-argons-new-prices-on-ai-studio)
- [2027-01-01: Gemini 3.8 Flash's new prices on AI Studio](#2027-01-01-gemini-38-flashs-new-prices-on-ai-studio)
- [2027-01-01: Gemini 3.6 Flash's new prices on AI Studio](#2027-01-01-gemini-36-flashs-new-prices-on-ai-studio)
- [Test the thinking levels of Gemini 3.7 Flash, 3.5 Flash, 3.1 Flash-Lite and 2.5](#test-the-thinking-levels-of-gemini-37-flash-35-flash-31-flash-lite-and-25)
- [Do our prompts reach long-context prices?](#do-our-prompts-reach-long-context-prices)
- [Stages from the record with a config that can't be used](#stages-from-the-record-with-a-config-that-cant-be-used)
- [Hint at similar configs the app still supports](#hint-at-similar-configs-the-app-still-supports)
- [Key LLM requests by the model rather than the provider](#key-llm-requests-by-the-model-rather-than-the-provider)
- [Verify the prompt and schema of `layout`](#verify-the-prompt-and-schema-of-layout)
- [Tune `layout`'s detection](#tune-layouts-detection)
- [A real run of the new `layout`](#a-real-run-of-the-new-layout)
- [Record the cello fixture again](#record-the-cello-fixture-again)
- [Verify the prompts and schemas of `analyze`](#verify-the-prompts-and-schemas-of-analyze)
- [Verify the prompt and schema of `extract`](#verify-the-prompt-and-schema-of-extract)
- [Beam grouping and stems as printed, in the prompts](#beam-grouping-and-stems-as-printed-in-the-prompts)
- [Verify the prompt and schema of `review`](#verify-the-prompt-and-schema-of-review)
- [Verify the prompt and schema of `apply_review`](#verify-the-prompt-and-schema-of-apply_review)
- [Give each `apply_review` call only what it uses](#give-each-apply_review-call-only-what-it-uses)
- [Confirm the decisions made while building `extract`, the MEI builder and `engrave`](#confirm-the-decisions-made-while-building-extract-the-mei-builder-and-engrave)
- [`review`'s crops without boxes too](#reviews-crops-without-boxes-too)
- [Compare `review` with and without renderings as model input](#compare-review-with-and-without-renderings-as-model-input)
- [The cache's lifetime for Claude: 5 minutes or 1 hour](#the-caches-lifetime-for-claude-5-minutes-or-1-hour)
- [Zoom crops on request](#zoom-crops-on-request)
- [Zoom crops accumulated across stages](#zoom-crops-accumulated-across-stages)
- [New and existing voices as separate entries in the schema](#new-and-existing-voices-as-separate-entries-in-the-schema)
- [A failed check goes back to the model](#a-failed-check-goes-back-to-the-model)
- [Nested tuplets](#nested-tuplets)
- [Beams across bar lines](#beams-across-bar-lines)
- [Tuplets across bar lines](#tuplets-across-bar-lines)
- [Brackets across stretches](#brackets-across-stretches)
- [Nested `mdiv`s](#nested-mdivs)
- [Chord symbols and figured bass](#chord-symbols-and-figured-bass)
- [Repeat signs](#repeat-signs)
- [Harp pedals](#harp-pedals)
- [Percussion staves](#percussion-staves)
- [Staves with other numbers of lines than five](#staves-with-other-numbers-of-lines-than-five)
- [Microtonal accidentals](#microtonal-accidentals)
- [Older accidental conventions](#older-accidental-conventions)
- [Transposing instruments](#transposing-instruments)
- [A staff that begins or ends in the middle of a system](#a-staff-that-begins-or-ends-in-the-middle-of-a-system)
- [Alternative versions of passages](#alternative-versions-of-passages)
- [Lyrics](#lyrics)
- [Tempo marks repeated over several staves](#tempo-marks-repeated-over-several-staves)
- [The MEI header after MEI 6](#the-mei-header-after-mei-6)
- [Check the edition's description against the MEI 5 guidelines](#check-the-editions-description-against-the-mei-5-guidelines)
- [Decide between colour, grayscale and binarized](#decide-between-colour-grayscale-and-binarized)
- [Design the validity check of stages](#design-the-validity-check-of-stages)
- [Decide what a re-run does with a newer step version](#decide-what-a-re-run-does-with-a-newer-step-version)
- [Decide how pieces are numbered](#decide-how-pieces-are-numbered)
- [Decide how to show the original in `fix_mei`](#decide-how-to-show-the-original-in-fix_mei)
- [Make the engraving look like a commercial edition](#make-the-engraving-look-like-a-commercial-edition)
- [Refine the MEI view by using it](#refine-the-mei-view-by-using-it)
- [The format gap report](#the-format-gap-report)
- [Test the installed app on a real Android phone and an iPhone](#test-the-installed-app-on-a-real-android-phone-and-an-iphone)
- [Test the desktop app on the project owner's computer](#test-the-desktop-app-on-the-project-owners-computer)
- [Try the desktop app's package on macOS and Windows](#try-the-desktop-apps-package-on-macos-and-windows)
- [Unsigned desktop builds by GitHub Actions](#unsigned-desktop-builds-by-github-actions)
- [Rewrite the README](#rewrite-the-readme)
- [Help](#help)
- [Try `analyze` on an excerpt that starts or ends mid-page](#try-analyze-on-an-excerpt-that-starts-or-ends-mid-page)
- [Test the finished pipeline on Kinderscenen](#test-the-finished-pipeline-on-kinderscenen)
- [Test the extraction on two-note tremolos](#test-the-extraction-on-two-note-tremolos)
- [Test the finished pipeline on the two editions of Für Elise](#test-the-finished-pipeline-on-the-two-editions-of-für-elise)
- [Measure the prompt lengths](#measure-the-prompt-lengths)
- [Compare reading a straightened system with a slanted one](#compare-reading-a-straightened-system-with-a-slanted-one)
- [Compare the symbolic format with plain LilyPond](#compare-the-symbolic-format-with-plain-lilypond)
- [Pitch guides](#pitch-guides)
- [Notehead detection on Kinderscenen](#notehead-detection-on-kinderscenen)
- [Notehead detection on Für Elise](#notehead-detection-on-für-elise)
- [Fix the notehead templates by hand](#fix-the-notehead-templates-by-hand)
- [Templates for what is mistaken for noteheads](#templates-for-what-is-mistaken-for-noteheads)
- [Typesetting parameters measured from the original](#typesetting-parameters-measured-from-the-original)
- [Sort the statistics' project lists by name](#sort-the-statistics-project-lists-by-name)
- [Search the statistics' project lists](#search-the-statistics-project-lists)
- [Keep a run going while another page of the app is open](#keep-a-run-going-while-another-page-of-the-app-is-open)
- [Check Access's token in the Worker](#check-accesss-token-in-the-worker)
- [Build the test environments](#build-the-test-environments)
- [An Android app](#an-android-app)
- [Closing cadenza during a run](#closing-cadenza-during-a-run)
- [A run in a background tab](#a-run-in-a-background-tab)
- [Google Drive](#google-drive)
- [Model configs per kind of work](#model-configs-per-kind-of-work)
- [OpenRouter's prices in the config form](#openrouters-prices-in-the-config-form)
- [Open-weight models through OpenRouter, GLM first](#open-weight-models-through-openrouter-glm-first)
- [T-Systems as a provider](#t-systems-as-a-provider)
- [Try a run on a real phone that goes to another app](#try-a-run-on-a-real-phone-that-goes-to-another-app)
- [The Worker finishes an LLM call on its own](#the-worker-finishes-an-llm-call-on-its-own)
- [Remove the override of `minimatch`](#remove-the-override-of-minimatch)
- [A run mode between Auto and Manual](#a-run-mode-between-auto-and-manual)
- [A "needs you" state for stages](#a-needs-you-state-for-stages)
- [Split the whole-score analysis of long scores](#split-the-whole-score-analysis-of-long-scores)
- [Choose places by tapping the score](#choose-places-by-tapping-the-score)
- [Links between observations made by the model](#links-between-observations-made-by-the-model)
- [More about the transcription in the MEI](#more-about-the-transcription-in-the-mei)
- [Undo and redo could bring the change into view](#undo-and-redo-could-bring-the-change-into-view)
- [Go straight to the flagged pages in `fix_layout`](#go-straight-to-the-flagged-pages-in-fix_layout)
- [Stages that would run as no-ops stay finished](#stages-that-would-run-as-no-ops-stay-finished)
- [Keep `fix_mei`'s edits through a re-run](#keep-fix_meis-edits-through-a-re-run)
- [Going back to an earlier applied version in `fix_mei`](#going-back-to-an-earlier-applied-version-in-fix_mei)
- [Running the pipeline on the server](#running-the-pipeline-on-the-server)
- [Entering the LLM keys in the app](#entering-the-llm-keys-in-the-app)
- [Keeping manual fixes per item](#keeping-manual-fixes-per-item)
- [Forking a project](#forking-a-project)
- [Timeouts for LLM calls](#timeouts-for-llm-calls)
- [Gemini's `extract`: an early empty answer, and the new schemas](#geminis-extract-an-early-empty-answer-and-the-new-schemas)
- [Replay fixtures of real projects](#replay-fixtures-of-real-projects)
- [Scenario tests with the fake model](#scenario-tests-with-the-fake-model)
- [The model configs' list on the settings page](#the-model-configs-list-on-the-settings-page)
- [Check what stopped calls cost at the providers](#check-what-stopped-calls-cost-at-the-providers)

## The tasks

### Accept LilyPond's pitch names in the lens, with a warning
`#optional`

Models trained on LilyPond write `fis`, `bes`, `ees` despite the prompt (Opus 5.5 did in a real `extract`, 2026-11-09), and the parser rejects them, which makes the whole answer unusable. Instead, code would accept them and write the most likely printed form: in LilyPond `fis` is the pitch that sounds, so it becomes `f` where an F is already sharp at that point (the key signature, or an accidental earlier in the measure in that voice) and `\sharp f` otherwise, the reading with the fewest printed accidentals (wrong only for a courtesy accidental, or a misreading). Each conversion gets a warning (about the lens: "Stretch 3, voice 1: the model wrote `fis`, a sounding pitch; code wrote it as `\sharp f`."), which `review` follows up on the page like any warning (`docs/stages/music.md`, `review`, "Warnings are followed up"), raising an issue with a real location where code's guess is wrong. Not an issue raised by code: code can't say which printed note it is about, and issues are about the page. The work: the checks reject such names today (`parseVoice`), and the conversion needs each voice's accidental state through the measure, carried across stretches and systems for a measure that continues, which only the MEI builder works out today; `extract`'s and `apply_review`'s answers alike. The follow-up round for failed checks (`docs/stages/music.md`, `extract`, "Later, perhaps") would fix such slips too, by asking the model again.

### British or American English in the app
`#decision` `#style`

**Only the texts users see** (the project owner, 2026-12-06): everything the app shows, from buttons, labels and hints to dialogs, toasts and error messages, the About and Help pages, and the docs for users (the READMEs on installing). **Not the code:** identifiers, comments and the developers' docs are out of scope. Today the user-facing texts mix the two: the new `layout` field is "Overlay color" (the project owner, 2026-12-06), while other texts write "colour". Decide on one, write it into `docs/style.md`, and go through every user-facing text to make them consistent.

### British or American English in the prompts
`#decision` `#experiment`

The prompts (`packages/prompts`) mix the two as well. Models may follow American English better, since most of their training text is American (the project owner's guess, 2026-12-06); whether it makes any measurable difference is unknown. Decide on one for the prompts (it may differ from the app's), and make every prompt consistent. Changing a prompt's text changes its version and every request, so do it together with another prompt change where possible.

### Move the tasks to GitHub issues
`#next-release`

After the first release, work turns from quick, large changes to one issue at a time with mostly localized changes, and outside users (and perhaps contributors) report problems: GitHub issues are the place for that (discussed 2026-11-03). So the tasks in this file go, gradually: some are done, the rest are moved to issues, reworded and organized on the way (the tags become labels), and fewer and fewer new tasks are added here, until only "Delete the tasks file" is left. Decisions still go into the docs, as now.

### Delete the tasks file
`#next-release`

Once this file holds only this task (see "Move the tasks to GitHub issues"), delete it and work with GitHub issues from then on: update `CLAUDE.md` and the docs that point here (`docs/overview.md`'s "The docs" and §15, and the references to tasks by name across the docs). Temporary task files in feature or release branches stay possible later.

### A manual test suite
`#manual-test` `#owner`

A documented, step-by-step list of behavioural tests for trying the app by hand before showing it to anyone: covering the decisions in the docs and the edge cases the code handles (re-runs and carried manual stages, retries after a failed call, the cache, the spending cap, the views and their toggles, both layouts and themes, the desktop version, …). Each test: what to set up, what to do, what should happen. The project owner runs them; they also tell what is worth an automated test.

A first version is in `docs/manual-tests.md` (2026-11-01): nine stories, each a script of many actions in a row (the project owner's brief: no clean slate per case, stories of what a user might do, sized for a person), a smoke run of about 45 minutes and a full run of about 5 hours, with the fake models and `curl` for the configs the app can't make yet. Left to do:
- **The project owner reviews it** and runs it once; the expected results come from the docs and may be wrong where the docs are.
- **Multi-device tests wait for a real deployment** (§16, "Deployment"): listed at the end of the file, to be written as stories then, with real phones, Firefox and Safari.
- **Stories to add** once built: the format gap report. (The model configs: story 10, 2026-11-05; `apply_review` and further reviews: in stories 1 and 3, 2026-11-02; `human_review`: in stories 2 and 3, 2026-11-04.)
- **The setup becomes a test environment** once those exist ("Build the test environments"), so the stories start with one command.

### Human review: where clarifications and issue cards are
`#next` `#style`

From the project owner (2026-11-16):
- "Add clarification" doesn't look like a button, and it isn't clear whether it is meant for the system above it or below it.
- It sits below all the issues of its system, so by the time it is reached the system is often out of sight. The same goes for where the card of a new issue appears.
- In general, issue cards can be so far below their system that the score is no longer visible.

### Clean up the codebase

Go through the entire codebase and clean it up: dead code, duplicated helpers, names and comments that no longer say what the code does, modules that grew too large, tests that test the same thing twice, and bugs found on the way. Behaviour stays as it is, bugs aside. A massive rewrite isn't expected.

**The plan** (decided with the project owner, 2026-11-14): a review in levels, bottom-up, then a plan, then the fixes, done over several sessions with as few tokens as possible.
- **What is reviewed:** the code of `packages/`, `apps/` and `scripts/`, about 54k lines (about 700k tokens) in about 350 files. Left out: generated files (`apps/worker/worker-configuration.d.ts`) and data (`apps/worker/src/llm/modelList.ts`), `package-lock.json`, `THIRD_PARTY_NOTICES.md`, `testset/`, `fixtures/`. `styles.css` is checked against `docs/style.md` (unused rules, values that should be tokens, duplication), not for bugs. Test files get a light pass, mainly for gaps and tests that test the same thing twice.
- **The notes live in the repo,** in a `review/` folder committed on the working branch, since a container doesn't outlive the sessions this takes; the folder is deleted when the work is done.
- **A fresh context for every batch:** most of the cost isn't reading the code, but the whole context being sent again with every tool call as a session grows. So each batch of level 1 (about 60–80k tokens of code) and each group of the higher levels gets a fresh session or subagent; only notes go up a level, never the code, which a higher level re-reads selectively, where a finding needs it.
- **Level 1, every file on its own:** small issues (duplication within the file, low-level bugs, race conditions, overflows, off-by-ones, unhandled errors and promise rejections, wrong types and casts, dead code, names and comments that lie). For each file, a concise description of what's in it, with the names of its exported functions, types and constants and what it imports, so that the next levels work from the notes.
- **Level 2, groups of about 6–10 files, and on up** (about 3–4 levels in all: files, about 40 groups, about 6 components, the whole app): what should be shared but isn't, architectural improvements, what could be made testable that isn't, how things are built and what depends on what, written down at each level for the next. Each level writes its own list of what to look for before it starts.
- **The groups are chosen with care,** not by folder alone: dependencies form a complicated graph, and the choices should be smart ones. What is shared by many (e.g. the code all stages share: the pipeline's runner, the Worker's recording of outputs, the cache keys) is more important to see together than all the code one stage uses (e.g. everything about `extract`). A group is code that has to agree with itself: both sides of a request (the web app and the Worker), the writer and the readers of a stored format, the code that computes a key and the code that looks it up.
- **Findings are marked certain, or to be checked at the next level:** a file read on its own gives false positives ("this looks racy"), which the next level confirms or drops.
- **The plan:** once every level is done, the findings are made to work together (merged, ordered by what depends on what, conflicts resolved) and written down as steps in `review/`.
- **The fixes, in batches by priority,** each with the tests run and committed; a bug is reproduced in a test first (CLAUDE.md).
- **The practices that need reinforcing go into CLAUDE.md,** the most important outcome: what kept going wrong, said as rules short enough to be followed.
- **The estimate:** about 4–6M tokens for the review up to the plan (mostly cached input, a few hundred thousand of output), and 5–15M for the fixes, depending on how many there are. Done in one long session instead of fresh batches, the review would cost several times more.

### A guide to periodic code reviews
`#docs` `#decision`

If the code review of November 2026 ("Clean up the codebase") turns out well, write a doc on doing such reviews once in a while: the levels, the subagents one at a time, the notes in the repo, the plan and the fixes, adjusted by what went well or poorly (`review/summary.md`, "How effective was the review", and the planned fixes that didn't hold, `review/fixes.md`). One thing to add that this review didn't ask for explicitly: **brittle tests, hacky testing and testability** as things to look for at every level (the project owner cares about them a lot). And a rule the November review learned the hard way (the project owner, 2026-11-17): **every level and the plan flag the kind of each proposed change, not only its size.** A change is put to the project owner when it is **big** (even a clear improvement that keeps behaviour) **or** changes what the user sees or gets (texts, labels, URLs, looks, defaults, what an action does) without fixing something clearly broken, however small: such a change is a preference, and the owner's call. The plan's summary for the owner lists all of them; none hides in a batch of small fixes; and a fix that finds one the plan didn't flag doesn't make it, but reports it.

### Clean up the docs before the first release tag
`#next-release` `#docs`

Right before the first release tag (§11, "Branches and releases"): go through the entire `docs/` folder and clean it up: what is outdated, repeated or contradicts the code or another file, notes of decisions that no longer need their history, and the overview's summaries against the files they sum up.

**The plan** (decided with the project owner, 2026-11-14): the same as the code's ("Clean up the codebase"): a review in levels, bottom-up, then a plan, then the fixes, done over several sessions with as few tokens as possible.
- **What is reviewed:** `docs/` (about 750 kB, about 200k tokens; `tasks.md` only for tasks that are done or say what belongs in the other docs), the READMEs (the root's, `apps/worker`'s, `apps/desktop`'s, `testset/`'s, `apps/worker/model-list/gather/`'s) and CLAUDE.md. Not the copies of providers' pages under `apps/worker/model-list/gather/sources/`.
- **The notes live in the repo,** in a `review/` folder committed on the working branch, deleted when the work is done.
- **A fresh context for every batch** (a large file split by its sections, small files together), and only notes go up a level.
- **Level 1, every file or section on its own:** statements that the code contradicts (checked against the code, with the code review's notes of each file as an index where they still exist), what is outdated, unclear or wrong, history that no longer needs telling, the style the docs keep (`docs/overview.md`, "The docs"; `docs/tasks.md`'s top). For each file or section, a concise description of what it covers and its main decisions.
- **Level 2, by topic across files, and on up:** the same topic in several files (e.g. the cache in the overview, `database.md` and `llm.md`), what is repeated, what contradicts, what is in the wrong file, the overview's summaries against the files; and at the top, the structure of the docs as a whole: what goes where, what could be shorter. The topics are chosen with care, like the code's groups. Each level writes its own list of what to look for before it starts.
- **Findings are marked certain, or to be checked at the next level.**
- **The plan:** the findings made to work together and written down as steps in `review/`; **a contradiction between the docs and the code, or a decision that isn't clear, is put to the project owner,** not settled by the review (CLAUDE.md: the docs can contain mistakes).
- **What the review may not decide** (the project owner, 2026-11-17, after the code review changed a user-facing text by preference): the docs review never decides how the app should behave. A fix makes the docs match the code, or a decision of the owner's, or asks; a proposal that would change behaviour (in the docs or, through them, in the code) is put to the owner, however small. So is any big change, such as restructuring the docs. Size alone is never the test: the plan's summary for the owner lists everything of either kind.
- **The fixes, in batches,** each committed.
- **The practices that need reinforcing go into CLAUDE.md:** how the docs are kept, said as short rules.
- **The estimate:** about 1–2M tokens for the docs, and 1–2M more for checking them against the code (less if the code review's notes still exist), then 1–3M for the fixes.

### Run the whole manual test suite before the first release tag
`#next-release` `#manual-test` `#owner`

Once, right before the first release tag: every story of `docs/manual-tests.md`, the full run, not only the smoke run. What fails becomes a bug task; what the stories got wrong is fixed in them.

### The costs view: the order of long lists
`#decision`

`docs/statistics.md`, "The costs view". **The order of the lists that grow** (projects, PDFs, configs) in the filters: today the most expensive first, over all time; to decide (sorting and searching the statistics' project lists are tasks of their own).

### The costs view: mark costs from a borrowed price
`#decision` `#owner`

`docs/llm.md`, "Models the user adds, and their prices": the docs say the costs view marks the costs computed from a borrowed price (a model added by hand and priced as a listed one) as estimated from another model's, but nothing builds it (found by the code review, 2026-11-17). The calls keep the model the price was borrowed from (`price_json.borrowedFrom`), so the Worker could send it with the costs. To decide: build the mark (where, and how it reads), or drop the promise from the docs.

### Heartbeats of manual stages being edited
`#optional` `#decision`

Proposed 2026-10-30. While a manual stage's editor is open, the browser sends a heartbeat once a minute (as a running stage does, docs/database.md), saying whether anything was changed since the last one, and perhaps whether the editor was touched at all (scrolling, clicking, typing). Uses:
- **Statistics:** reading and comparing without changing anything is work too, and saves alone miss it (the Effort tab's active time in manual stages counts the minutes with a save). Even if this is built, counting that time as active manual work in the statistics is undecided.
- **Two devices:** another device could show that a manual stage is open in edit mode elsewhere, and either sync the edits automatically or just warn, to avoid conflicting edits (today only optimistic locking guards against them, §4).

### Rethink the Statistics page as one concept
`#optional` `#decision`

The tabs measure different targets in different ways, because the data offers no single clean one (the reasons, from the project owner: `docs/statistics.md`, "Why the tabs differ"). Some day, perhaps: one concept for the whole page, with consistent definitions of a project, a page, work and time across the tabs. Not now (decided 2026-10-30): the statistics aren't a scientific experiment, and what is built is probably good enough for a while. Two optional tasks would help it: "Tags for projects" and "A "done" mark for projects".

### Zoom on the human review's screen
`#decision` `#manual-test` `#owner` `#next-release`

The human review's screen is the editable Transcription (`docs/stages/music.md`, `human_review`, built 2026-11-15), whose crops are as wide as the view, with no zoom of its own: the browser's pinch zoom is all there is for now (decided 2026-11-15, the project owner). To try on a phone above all: can an issue's details be seen well enough on a crop, and can a clarification's boxes be drawn precisely enough (two taps at opposite corners, the handles)? Then decide whether the screen needs a zoom of its own, e.g. a crop opened larger to draw on. Also to judge on a touchscreen: whether every card being editable is too much (the fallback decided: the cards look as in any Transcription, with a small pencil button that turns one into the editable one).

### Decide how the Transcription's boxes should look on a phone
`#decision` `#style`

**The problem** (found by the project owner on the deployed app, Android, 2026-11-10): in the Transcription (`docs/stages/music.md`, "The Transcription"; `ExtractionView.tsx`), the boxes of issues and warnings cover far too much of the score on a phone, the numbers especially: each box has its label filled in its colour inside the top left corner, as the layout's system labels, and at a phone's scale those labels sit on noteheads, accidentals and marks, the very things the box asks about. The toggle hides all the boxes, which helps for a quick look but loses the link between the music and the issues.

**Proposed** (2026-11-10, to decide), like `human_review`'s original, where all boxes are dimmed (45%) and the selected one isn't, but further:
- **Unselected boxes:** a thin, faint frame, without a number; a thin frame hides little, the filled labels hide the most. The box and its card below the system stay linked by colour, as now (the card's edge has its box's colour).
- **The selected box:** at full strength, with its number. Selected by tapping it (which also brings its card into view, as now) or its card; tapping it again or another changes or clears the selection; nothing selected when the view opens.
- **Warnings** the same: dashed frames, "!" only when selected.
- **The toggle stays,** for a clean look.
- **One rule at every width,** so the wide view gets calmer too.

### Tags for projects
`#optional` `#decision`

Proposed by the project owner (2026-10-29). Arbitrary tags on projects, added by the user ("baroque", "stained paper", "choir"). For organizing and finding projects in the app (the project picker, a filter by tags), and for the statistics: every tab's project filters could select by tags (e.g. projects tagged "baroque" and "stained paper"), so the averages and estimates come from projects similar to the next one, as the "i" texts already suggest. A user could also mark the projects they consider finished with a tag of their own ("done", "happy"). To decide: where tags are added and shown (the project's actions, the header); whether tags are suggested from the ones used before.

### A "done" mark for projects
`#optional` `#decision`

Proposed by the project owner (2026-10-29). A toggle on each project, set by the user when satisfied with the result: a much clearer signal than the finished pipeline the statistics use today (Run times, the average cost per page's "unfinished pipeline"), which says nothing about whether the result still needs work. To decide: whether the statistics then use the mark instead of the finished pipeline, or both (e.g. the mark where it is set).

### Check export and import on a large project
`#next` `#next-release`

An import sends all the rows of a project's pipeline to the Worker in one request (`POST /api/projects/import`), which parses them and writes them in one D1 batch, after the browser has asked which content objects are missing (`POST /api/content/missing`, 200 hashes each, one R2 `head` after another) and uploaded those (`docs/database.md`, "Exporting and importing a project"). **Checked by the project owner, 2026-11-24:** Liszt's Consolations (22 pages, 132 systems with the fake model) run in a blank local instance, exported, and imported into the deployed instance (commit `213717c`), where the PDF was new, so that every row was written in full (importing into the instance that exported it writes little, and local SQLite enforces neither D1's limits nor the CPU time). It **worked**, and the project arrived complete, but two kinds of request went far over the Workers free plan's 10 ms of CPU, tolerated by Cloudflare this time: the import itself (a 15.8 MB body, 543 ms) and each `content/missing` (60–75 ms, about 9 s of wall time). Every other request stayed at 11 ms or less. **Built** (the code review's batch 11, 2026-11-25; `docs/database.md`, "Exporting and importing a project"): the import goes in several requests (the head, which makes the project marked `importing`; the content check, at most 20 hashes a request; the rows a table and a chunk at a time, each table's rows in one statement; the end), the project hidden until its last request, an unfinished import removed when the same file is imported again. The Node host's tests enforce D1's limits, and a test imports a 15.8 MB `project.json` in 127 requests within them. **What is left:** the owner tries it again (the review's fixes deployed 2026-12-01) the same way on the deployed instance (a blank local instance's Consolations, exported and imported where the PDF is new), and looks at the CPU time of the requests (`POST /api/projects/import`, `…/import/rows`, `…/import/finish`, `content/missing`) in the Worker's logs.

### Go through the code review's items for the owner
`#next` `#owner` `#decision`

The code review's fixes (`review/`, batches 1–39) left, by the rule "ask before changing what the user sees, or anything big", every such change undone and written down as "For the owner: …" in `review/fixes.md`, under each batch's section (49 lines, some with several items; the Status table in `review/plan.md` sums them up per batch). Go through them, decide each (do it, change it, or drop it), and have the decided ones done; a decision goes into the docs file that covers its topic, and an item worth keeping for later becomes a task here. Some items were picked up by a later batch: check the later sections before deciding. Among them: texts and labels, the two disabled opacities and the 479/480 px breakpoints (batch 38), the minimum gap of 0.005 between bar lines and the bar-line editor's new behaviour (batch 34), two pieces at one system refused or dropped (batches 30, 34), whether an extract issue must have a box on its own system (batches 29, 34), Run times' averages (batch 35), the project picker's arrow keys (batch 39). Code comments point into `review/` (`route.ts`, the snapshot tests' headers): update them before the folder is deleted.

### Make the code review's learnings into CLAUDE.md rules
`#next` `#owner` `#decision`

The code review's most important outcome (the task "A guide to periodic code reviews"): the practices that kept going wrong, as rules in `CLAUDE.md` short enough to be followed. `review/summary.md` proposes them (§6, "Proposed CLAUDE.md rules", each with the pattern it answers), from the kinds of problem found and their likely causes (§3, §4), and says how well the review worked (§7). Discuss them with the project owner, settle the wording, and add them to `CLAUDE.md`; what concerns how reviews are done goes into the task "A guide to periodic code reviews".

### Fewer provenance rows for the stages that read the whole score
`#next-release` `#owner`

**What happened** (the project owner, 2026-11-25): the day after importing Liszt's Consolations (22 pages, 132 systems with the fake model) into the deployed instance (the task "Check export and import on a large project"), Cloudflare's email said the account had gone over the free plan's **100,000 rows written to D1 per day**. The import's requests had all succeeded. As far as we know, D1's free plan refuses queries once the day's limit is reached, until 00:00 UTC; the import probably crossed it near its end. Check Cloudflare's current docs.

**Why so many rows:** `output_inputs` (the outputs each output was made from, §5.2) grows with the square of the number of systems. Each `review` output and each `apply_review` output reads the whole score, so it gets one row per system's extraction and more. Counted on the fake replay fixture (one page, six systems; recounted 2026-12-03): 347 rows of `output_inputs` for 41 outputs. Every output of a `review` or `apply_review` stage has the same inputs, the stage's whole list: `review`'s 11 (n + 5: every system's extraction, the checks, the page's layout and image, the observations, the pieces); the recipe's `apply_review` 17 (2n + 5: the same, and the review's entry for every system); the `apply_review` after the human review 12 (n + 6: its one entry instead of the review's). An `apply_review` writes an extraction for every system, changed or not, one output per call and its checks. Scaled to 132 systems, as an estimate (the calls guessed from the fixture's 2 of 6):

| Outputs | Count | Inputs each | `output_inputs` rows |
|---|---|---|---|
| `review` | 132 | ~137 | ~18,000 |
| the recipe's `apply_review` | ~177 | ~269 | ~48,000 |
| the `apply_review` after the human review | ~133 | ~138 | ~18,000 |
| everything else | | | a few thousand |

D1 counts the writes to indexes as rows written too. `output_inputs` has a composite primary key, which SQLite keeps as a separate index, so each of its rows counts about twice: some 170,000 rows written for one import. The stages, outputs, calls, fingerprints and `stage_inputs` are small next to that.

**Not only imports:** running such a score on the deployed instance writes the same rows (`POST outputs`), and deleting a project, a Stop or a Retry deletes them again (`pipeline.ts`, `deletion.ts`), which counts too. So one long score, imported or run, uses about a day of the free plan's D1 writes. A sonata of 150 to 200 systems goes well over.

**Built** (2026-12-03; `docs/database.md`, "What a stage read" and "Maintenance scripts"): the outputs of `review` and `apply_review` record no inputs of their own, their stage's `stage_inputs` holding the same list; the Worker drops them whatever a client sends, the export leaves them out, the import of an older file skips them. Two scripts for the deployed database, in chunks until done or until D1 refuses for the day, run again on later days until they say they are done: `npm run d1:prune-inputs -w apps/worker -- --remote` deletes the rows written before; `npm run d1:purge-project -w apps/worker -- --project <id or name> --remote` removes one project completely, as if it had never been (costs included), refusing one that shares anything with another project.

**Left, for the owner:**
- Deploy (the change has no migration).
- Run `d1:prune-inputs --remote` once a day until it says none is left.
- Purge the Consolations with `d1:purge-project --remote`, then "Free up storage" an hour later for its objects in R2.
- Import the Consolations again, export it from a blank local instance first if the file is older than this change (an older file works too: its import skips the links), and compare the rows written that day (the dashboard's D1 metrics) with the measurement below.

**Measured** (2026-12-03, locally): the Consolations run to the end with the fake model in a blank instance (22 pages, 132 systems, 494 outputs, 333 calls; no human review), the rows a run, and so an import of its file, writes:

| | `output_inputs` | every table (rows) | rows written, with the indexes (estimate) |
|---|---|---|---|
| before | 66,476 (`review` 23,628, `apply_review` 41,985) | ~69,600 | ~145,000 |
| after | 863 | ~3,950 | ~12,000, and a few thousand for the import's own records |

The exported `project.json` is 9.1 MB instead of 15.8. `stage_inputs` (804 rows) holds what `review` and `apply_review` read.

### Measure the Worker's CPU time per LLM request
`#next` `#research` `#next-release` `#owner`

The Workers free plan allows 10 ms of CPU time per request; waiting for the provider doesn't count, but everything the Worker does with the request does: parsing the JSON with the images in base64, the cache key, writing the call record to R2, building the provider's request (and on Bedrock with an access key pair, signing it, which hashes the whole body), reading the answer. `review` sends the whole score with every call. `wrangler dev` doesn't enforce the limit, so it can only be measured on a deployed Worker (its CPU time per request in the dashboard's metrics or Workers Logs): a large `extract` and a `review` call on a long score, cached and not. If it is over, or close, fix what the measurement shows to be expensive (discussed 2026-11-06).
- **Measured with the fake model** (the project owner, 2026-11-12, a 30-page score on the deployed app; the dashboard's percentiles, every request of the Worker together): no errors of any kind, although p90 was about 25 ms in `layout` and 40 ms in `analyze`, and p999 about 50 and 60 ms. Cloudflare tolerates a Worker that runs over "infrequently" and stops it only when it does so "consistently", without saying where that line is, so the leeway can't be relied on. The fake model doesn't exercise building a provider's body or reading a streamed answer.
- **The browser gets the call's progress since 2026-11-14** (`docs/llm.md`, "A call's progress"): the adapters read their streams as they arrive, and the Worker streams an event a second to the browser; measure with it.
- **Gemini streams since 2026-11-12** (`docs/llm.md`, "Calling the providers"): the run on Debussy's first Arabesque with Gemini 3.1 Pro Preview on Vertex AI (2026-11-12) was measured with answers in one piece, so its `/llm` requests' CPU time doesn't carry over to a streamed answer (see candidate fix 2).
- **Per request:** Workers Logs are on: every request with its CPU time, and since 2026-11-12 a log line of the Worker's own under it, with the step, the call's label and the answer (`docs/database.md`, "The Worker's logs"), since Cloudflare redacts the ids in URLs. **To check on the first deployment with it:** that Cloudflare leaves our lines readable (the shortened ids above all). Next: a run with a real model, looking at the `/llm` requests apart from the others (outputs, heartbeats).
- **What the Worker does with an image today** (`apps/worker/src/llmCalls.ts`): it parses the request with the image in base64, decodes it (`atob`) and hashes its bytes (`sha256Hex`) for the call record only, then hands the base64 to the adapter, which writes it into the provider's JSON body. Parsing the request once and writing the provider's body once can't be avoided; both are native string handling, roughly linear in megabytes.
- **Candidate fix 1: the browser sends each image's hash** with the image, so the Worker neither decodes nor hashes it. The browser has the bytes and hashes them for nothing (in a Web Worker). The only downside: the Worker records a hash it hasn't checked, so a bug in the browser could record a hash that doesn't match the bytes sent. The hash is only kept for checking the image later, never part of a key (keys use recipe keys), and the browser is trusted with far more anyway (it makes the images and runs every stage).
- **Candidate fix 2: answers in one piece instead of streamed.** The adapters stream (`messages.stream(…).finalMessage()`; `docs/llm.md`: "so long answers don't hit timeouts"), so a long answer arrives as thousands of small events, each parsed apart in JavaScript, which may cost as much as the request. One response is one parse. Downsides: Anthropic's SDK may refuse a request without streaming when its expected duration is long (a large maximum of output tokens; to check); a connection silent for minutes risks being cut by something in between, which happened (2026-11-12): Cloudflare cuts a Worker's request that gets no response within 125 seconds (524), so this fix is out for long calls. Nothing is lost for progress: partial answers aren't shown.
- **Strong candidate if the others aren't enough: the browser builds the provider's exact body** (the project owner, 2026-11-06), and the Worker adds the credentials and sends the bytes on without parsing them, so its CPU time per request hardly depends on the request's size. The costs:
  - **The adapters are split:** building the request (each provider's format, cache marks, thinking, the schema's dialect) moves to the browser; reading the answer (tokens, cost, stop reason) stays in the Worker, which records the cost. The Worker's API is no longer the same for every provider.
  - **No SDK for sending:** Anthropic's SDK takes the neutral parameters, not a finished body, so the Worker sends with a plain `fetch`, and on Bedrock with an access key pair signs the request itself (e.g. `aws4fetch`).
  - **The key and the request can disagree:** today the Worker computes the request key and the call record from the very request it translates and sends, so they agree by construction. Without parsing the body, the browser sends the key and the request for the record beside it, and nothing checks them against each other: a bug that sent one body under another request's key would store the wrong answer under that key, served from the cache from then on. It is a matter of bugs, not security: each instance belongs to one person behind Cloudflare Access, and the Worker already trusts the browser's recipe keys for the images.
- **Not a fix: images as binary parts instead of base64.** Every provider wants base64 in its JSON body, so the Worker would have to encode them, which costs more than passing the browser's base64 through.
- **Ruled out** (the project owner, 2026-11-06): the paid Workers plan ($5/month, 30 s of CPU time by default), since it breaks "runs on free tiers" for every instance; sending each image once through the providers' Files APIs and naming it in later calls (a feature per provider, uploads that expire, Bedrock and Vertex AI different); preferring Bedrock API keys to key pairs to save the signing's hash of the body (small, and nothing for other providers); calling the providers from the browser (the keys would reach it).
- **Not a problem:** the RSA signature of Vertex AI's token exchange (native, well under a millisecond; `docs/llm.md`, "Authentication stays in the Worker's own code").

### Safe storage of the secrets in cadenza
`#decision` `#security`

`docs/desktop.md`: the desktop app keeps the secrets in plain text in `secrets.env` in its data folder, mode 600, as `~/.aws/credentials` and gcloud's credentials are kept. That protects them from other users, not from other programs running as the same user, nor from backups or syncing of the data folder. Think about storing them safely, by whichever means: the operating system's keychain (Electron's `safeStorage`), an encrypted file, or something else. Most ways mean the user can no longer edit the file in a text editor, so the app would need a form for the keys (see "Entering the LLM keys in the app").

### Spot-check the collected prices
`#owner` `#next-release`

The prices the gathering collected for all four providers (`apps/worker/model-list/<provider>.json`, from the excerpts in `gather/sources/<provider>/`; `docs/llm.md`, "The list of models and prices: code, generated"), checked by the project owner against the providers' own pages before the first release: a sample of models, regions and routings per provider, and anything that looks odd (a price far from its siblings, a model missing where it should be).
- **Vertex AI, against Google's billing catalog too:** a few prices looked up by hand with the commands in `gather/README.md` ("Cross-checking with Google's billing catalog, by hand"). Already compared (2026-11-06): Gemini 4 Argon, global and regional, matches the catalog.
- **Left out on Vertex AI for slips on Google's pages** (2026-11-06; the gathering prints them): Gemini 3 Flash Preview everywhere (no output price). If the page is fixed, gather again; if it isn't, decide whether to take its prices from the catalog by hand.

### 2026-12-01: Gemini 4 Argon's new prices on AI Studio
`#date` `#owner`

Google's pricing page announces new prices for Gemini 4 Argon on AI Studio from 2026-12-01: $4 input, $20 output, $0.20 cache read, per million tokens (now $2, $10, $0.10). The list has the prices valid on the day of the gathering (2026-11-06; `apps/worker/model-list/gather/README.md`, "Google AI Studio"), so from 2026-12-01 its calls are counted at the old ones. On that day or after, gather AI Studio again (`node model-list/gather/ai-studio.ts --download`, then `npm run model-list -w apps/worker`), and make a release with the new list.

### 2027-01-01: Gemini 3.8 Flash's new prices on AI Studio
`#date` `#owner`

Google's pricing page announces new prices for Gemini 3.8 Flash on AI Studio from 2027-01-01: $1.50 input, $7.50 output, $0.15 cache read, per million tokens (now $0.75, $3.75, $0.075). The list has the prices valid on the day of the gathering (2026-11-06; `apps/worker/model-list/gather/README.md`, "Google AI Studio"), so from 2027-01-01 its calls are counted at the old ones. On that day or after, gather AI Studio again (`node model-list/gather/ai-studio.ts --download`, then `npm run model-list -w apps/worker`), and make a release with the new list.

### 2027-01-01: Gemini 3.6 Flash's new prices on AI Studio
`#date` `#owner`

Google's pricing page announces new prices for Gemini 3.6 Flash on AI Studio from 2027-01-01: $1.50 input, $7.50 output, $0.15 cache read, per million tokens (now $0.75, $3.75, $0.075). The list has the prices valid on the day of the gathering (2026-11-06; `apps/worker/model-list/gather/README.md`, "Google AI Studio"), so from 2027-01-01 its calls are counted at the old ones. On that day or after, gather AI Studio again (`node model-list/gather/ai-studio.ts --download`, then `npm run model-list -w apps/worker`), and make a release with the new list.

### Test the thinking levels of Gemini 3.7 Flash, 3.5 Flash, 3.1 Flash-Lite and 2.5
`#owner` `#manual-test` `#next-release`

`apps/worker/model-list/gather/gemini-models.json` gives these models the three levels low, medium and high, without a real call to back them:
- **Gemini 3.1 Flash-Lite:** assumed. It isn't in the table of Google's page "Gemini thinking" ("Controlling thinking"), and its model page only shows `thinking_level="high"`.
- **Gemini 2.5 Pro, 2.5 Flash and 2.5 Flash-Lite:** from that table, but these models used to want a token budget instead of a level, and the app has never sent them one.
- **Gemini 3.7 Flash and 3.5 Flash:** assumed (2026-11-06). Only Vertex AI offers them, so they aren't on AI Studio's pages; tested on Vertex AI.

For each, make a model config on AI Studio (Vertex AI for the last two) with each effort and press Test (`docs/llm.md`, the paragraph on Test); remove a level that is refused from `gemini-models.json`, or the model if it refuses them all.

### Do our prompts reach long-context prices?
`#research`

`docs/llm.md`, "Supported models, prices and the config form": the prices are the short-context ones (decided 2026-11-04). Check, once real runs exist, whether a prompt of ours ever reaches a provider's threshold for long-context prices (Gemini's Pro models: more than 200K tokens of prompt; Claude's long-context variants on Bedrock; Haiku 5.5: more than 100K), for every provider and family the release supports. The likeliest is `review` on a long score, which sends the whole score with every call. The data is there: every call's prompt is the sum of its `input_tokens`, `cached_tokens` (cache reads) and `cache_write_tokens` in `llm_calls`, so a query over the calls of real runs answers it; each provider's exact rule (which tokens count towards the threshold) is checked on the way. If a prompt does reach one, a new task: get the long-context prices and use them where they apply.

### Stages from the record with a config that can't be used
`#optional` `#decision`

`docs/llm.md`, "No longer supported" (2026-11-05): a stage whose model config was deleted or is no longer supported can't start, even when every one of its calls would be served from the record without a call. Whether such a stage should be used after all (nothing is paid, nothing is sent), and how the UI would then show the config (in red today, which would be confusing for a stage that runs without problems). Rare: it needs a new list of models, or a deleted config, between two runs of the same stage.

### Hint at similar configs the app still supports
`#nice-to-have`

`docs/llm.md`, "No longer supported": when a config is no longer supported, a hint at similar configs the app does support, starting from the part the reason names (the first in the form's order that isn't supported) and keeping everything before it: the same model on the same provider in other regions or routings ("The app still supports Claude Opus 4 on Bedrock in eu-central-1, …"), else on other providers ("… on OpenRouter and Anthropic"), else other models of the family on the same provider; the efforts the model still takes; the credentials the adapter takes now. Shown in the stage's failure and on the settings card, and useful in the clone form. Not hard with the list's lookups (`placesOf`, `modelsOf`, `effortsOf`); the wording and how much to list are the work.

### Key LLM requests by the model rather than the provider
`#optional` `#decision`

Today the request key and the stage key include the model config's provider (§5.2, `docs/llm.md`, "Calling the providers"; `llmStageKey.ts`), so moving a project between providers of the same model (Claude on Anthropic's API and on Bedrock, Gemini on AI Studio and on Vertex AI) pays for every call again. Discussed 2026-12-02, nothing decided:
- **Probably the same answers:** Claude and Gemini are their makers' own weights on every provider that serves them (Anthropic says its models are the same on every platform), so the same model version at the same effort should answer alike, apart from the usual randomness.
- **What can differ:** our adapters translate a request differently per provider (Bedrock's older API version `bedrock-2023-05-31`; OpenRouter's OpenAI format, with `reasoning.effort` and `response_format`, which it translates again; how structured output is enforced; the largest image sent), so the model may not be given exactly the same; serving bugs that hit one platform only (Anthropic's postmortem of August–September 2025), rare and passing; a name that means another snapshot on another provider (the model checks catch some); and open-weight models (DeepSeek, GLM, Kimi on OpenRouter or Bedrock), where providers really differ (quantization, context limits, JSON support), and OpenRouter doesn't even pin who serves them.
- **The suggestion:** for models their maker serves, key by the model's own identity (e.g. `claude-opus-5-5`) and the effort, plus a version of each adapter's translation, raised whenever we change what a provider is sent; keep the provider for open-weight models.
- **To decide with it:** whether an answer served from a call made through another provider should show anywhere (the call's row names its `served_from`); a cached answer sends nothing to the other provider, so data residency isn't touched.

### Verify the prompt and schema of `layout`
`#owner` `#next-release`

The two phases' texts and schemas (`packages/prompts/src/layout2.ts`, `layoutStaves.ts`, `layoutSystem.ts`; `docs/stages/layout.md`): how a band, a frame and a bar line are to be judged, what a box must hold and what stays out (titles, headers, instrument names), what counts as a bar line, the history's wording (code's actions in the model's terms), the notes, before the first real runs. The first design's prompt (`layout.ts`) only runs for old projects' stages and needs no review. Best done with the task "A real run of the new `layout`", whose answers show where the wording misleads.

### Tune `layout`'s detection
`#next` `#owner` `#experiment`

Code's detection for `layout` (`packages/imaging/src/layoutDetection.ts`, `docs/stages/layout.md`) is a first version, ported from the experiments with their parameters, the braces added (detection version 2). Every miss costs the model a round, so it is worth tuning, but **the model is the authority:** a detection that sometimes fails is fine, one that makes a page worse isn't.
- **How:** on test-set pages, hard ones (Kinderscenen, Für Elise's first edition, the Consolations, Clair de lune's last page) and clean ones, drawn by `npm run layout-detection -w packages/imaging` (variants side by side with `--variant`, seeded searches with `--seed`, an `index.html` to look at them). Variants are shown to the project owner, **whose judgement is the ground truth,** one change at a time, and the chosen one is checked on all pages. **Not tuned to one scan:** the parameters (ink 35 darker than the paper, strokes over 90% of each staff, the blank gap of 0.7 staff heights, the strip margin of 0.01, the seeded search's thresholds) came from one or two pages. Each change that changes a result raises `LAYOUT_DETECTION_VERSION`, and the fake fixture is made again (`npm run fixture:fake`).
- **Known misses of the staves:** Bendel's last system's treble staff (seen in the fake fixture: its system 5 has one staff), Kinderscenen p. 3 and p. 6, Für Elise pp. 3 and 5, Mozart's bottom staves.
- **False staves:** on Kinderscenen p. 6's decorative border, and in Clair de lune's footer.
- **The proposals:** instrument names and measure numbers left out of the box (the model's call, but round 1 can't be accepted then); bar lines missed in Für Elise p. 2 and p. 6 and in Mozart; stems taken as bar-line candidates on the cello page; boxes taking in titles above the first system.
- **The braces' one regression** (detection version 2, 2026-12-06): Für Elise p. 2, system 5's bottom now takes in faint specks below the brace.

### A real run of the new `layout`
`#next-release` `#owner` `#experiment`

The new `layout` (`docs/stages/layout.md`) has only run with the fake model. A run with Opus 5.5 on test-set pages, hard and clean, by the project owner, looking at the artifacts "Staves" and "Systems" (what the model last saw) and at what `fix_layout` would still have to change. Among other things:
- **Round 1's satisfaction:** whether accepting code's drawing in round 1 is right, or the model accepts too readily (anchoring); if so, the prompt and drawings are tuned, or round 1 can't be satisfied.
- **The positions listed as numbers in each round's text** (the bands' middles, the box's edges, the bar lines): they may help precision, or encourage anchoring; easy to remove.
- **The colour's default** (`#ff82ff`) on colour scans, yellowed paper and coloured borders, and whether the config's hint is enough.
- **The schemas with Claude's constrained output** (flat, 1.6 and 2.2 KB, not yet probed: `docs/llm.md`, "Claude's limit on schemas"), and Gemini's.
- **The costs and the number of rounds** per page and per system, against the estimates (`docs/stages/layout.md`, "Costs").
- **Whether the notes carry enough** between fresh calls, or the model jumps back and forth.

### Record the cello fixture again
`#next-release` `#owner`

The replay's cello fixture (`fixtures/replay/bach_cello_suite_I_prelude-opus_5_5.s3l`) was recorded with `layout`'s first design (version 3); the new `layout` asks other questions (two phases, other places), which it can't answer, so it is skipped (`fixtures/replay/bach_cello_suite_I_prelude-opus_5_5/SKIP`, `docs/overview.md` §12). The project owner records it again with the current code (the page run with Opus 5.5, its `fix_layout` and human review done again), exported through the app; then its snapshots are made (`npm run replay -- --update --only …`), its `PATCHES.md` reviewed (the patches were for the old recording), and the `SKIP` file removed.

### Verify the prompts and schemas of `analyze`
`#owner` `#next-release`

`packages/prompts/src/analyze.ts` (and `analyzeForm.ts`, `analyzeChecks.ts`, `places.ts`): the page and whole-score texts, the metadata fields and the observations' shape, the confidence levels, the places (systems and bar lines by their labels), and the checks, before the first real run.

### Verify the prompt and schema of `extract`
`#owner` `#next-release`

`packages/prompts/src/extract.ts` (and `music.ts`, `lensForm.ts`): the text, what each call is given (the system's crop and stretch crops, the neighbours, the observations, what is carried over from the previous system), the lens as the answer's schema, the issues it asks for, and the checks, before the first real run (`docs/stages/music.md`, `extract`).

### Beam grouping and stems as printed, in the prompts
`#next-release`

**Found** (the project owner, 2026-12-06, in the cello fixture's human review, `fixtures/replay/bach_cello_suite_I_prelude-opus_5_5`): in the bariolage of systems 10 and 11, alternate notes are stemmed and beamed apart, up and down. `extract` read that correctly, but asked whether to encode it "as a single voice of sixteenths, ignoring the double stemming" or as two voices (issue 14), chose the first, and `review` kept it. The model understood the notation; it misunderstood its task, which is to transcribe what is printed within the lens's limits, not to judge whether a beam grouping matters musically.

**The prompt already asks for it** (`EXTRACT_SYSTEM`, `packages/prompts/src/extract.ts`, the same text in the fixture's requests): "beam grouping, and stem direction where it separates voices or hands" are listed as encoded exactly as printed. But the same paragraph invites the judgment: it opens with the test "would a player read it differently?" (a player reads bariolage as one line), and lists "the default stem direction of a single voice" as typesetting.

**To do:** reword it so that beam grouping and stems that separate voices are always transcribed as printed, never judged by the model, whatever their musical meaning; the test applies only to what isn't listed. Likely also an example (notes of one line stemmed and beamed apart are two voices), and a rule that an issue asks what the page says, never whether to encode it as printed. The same wording in `review` and `apply_review` where they speak of it (`music.ts` is shared). A new prompt version for each stage it changes.

### Verify the prompt and schema of `review`
`#owner` `#next-release`

`packages/prompts/src/review.ts`: the text, the whole score in every call and the append-only log of earlier calls' changes, what an issue it writes must hold (boxes, answers, class), and the schema, before the first real run (`docs/stages/music.md`, `review`).

### Verify the prompt and schema of `apply_review`
`#owner` `#next-release`

`packages/prompts/src/applyReview.ts`: the text, which issues a call gets and when a system gets a call, the typed patch stretch by stretch, the reasons asked for changes outside the issues' boxes, and the schema, before the first real run (`docs/stages/music.md`, `apply_review`).

### Give each `apply_review` call only what it uses
`#decision` `#experiment`

**The problem** (the project owner, found before the code review): after a human review was edited, `apply_review` sent again the calls of systems where nothing had changed, and paid for them; one of them failed because the account's balance was too low. The cause is the design, not a bug: every call's prompt (`apps/web/src/runApplyReview.ts`, `packages/prompts/src/applyReview.ts`) starts with the whole score as it was when the stage started, **all** the issues with their choices, and the log of the stage's earlier calls, then the call's own window; this shares a prefix for the provider's prompt cache (`docs/stages/music.md`, `apply_review`). An edited human review starts from the old one's answers, so the systems whose answers weren't touched still need applying and get calls again; but each request differs from the recorded one (the issues hold the changed answer; the log too after the changed system), so none is served from the record. §5.2 accepts that for requests that contain the whole score, which fits `review`; `apply_review` only carries out decisions on its window, and has the whole score only for the cache.

**The suggestion** (discussed 2026-12-02): a call gets only what it uses: its window as it is now (which already holds the earlier calls' changes, so no log and no whole score), the systems right before and after it, the links on them, the issues to apply and the other issues on those systems, and the warnings on them. A call for a system where nothing changed is then the same request as before and is served from the record at no cost; a call near a changed system still differs, as it should. What is lost: the context of the whole score (probably not needed by a stage that follows orders, with code's links and the neighbouring systems), and the shared prompt cache (each call is much smaller, so a run is probably cheaper overall on a long score; not measured). The work: the prompt (a new version), the request in `runApplyReview.ts`, `docs/stages/music.md`, and the replay fixture's request snapshots.

**An experiment first:** the new version must apply the answers just as well as the old one. Run both on the same scores and reviews with a real model, and compare what they apply, revert and change beyond the boxes (`docs/evaluation.md`), and what each run costs.

### Confirm the decisions made while building `extract`, the MEI builder and `engrave`
`#owner`

Each of them has a list "Decisions made while building it (to confirm)" in `docs/stages/music.md` (`extract`, built) and `docs/notation.md` ("MEI", built) and `docs/stages/engrave.md` (`engrave`, built).

### `review`'s crops without boxes too
`#optional` `#experiment`

`review` sends its crops with the issues' boxes drawn on them (decided, 2026-10-31). `docs/notation.md` ("Issues") proposed a clean copy of each crop as well, since lines over the music may get in the way of reviewing everything else. Add it only if experiments on the test set show that it helps.

### Compare `review` with and without renderings as model input
`#experiment`

`docs/stages/music.md`, "Renderings for the models", on the test set, some day: run it both ways and compare what it finds, counting false findings as well as extra correct ones. If renderings help, they become the default, and a config option of `review` can turn them off.

### The cache's lifetime for Claude: 5 minutes or 1 hour
`#experiment` `#decision`

`docs/llm.md`, "Prompt caching": Claude's cache breakpoints use the default lifetime, 5 minutes from the last use, so a call that takes longer than that lets the next call's prefix expire (`review`'s calls each read what the call before wrote). The 1-hour lifetime costs twice the input price to write instead of 1.25 times.
- After using the app with real models for a while: from the call records, how often Claude calls take longer than 5 minutes, separately for each step.
- If it happens often: calculate whether the 1-hour lifetime would save money, and how much.
- Then decide whether to build it at all, and if so whether to use it always, never, or as a global setting, a stage's config, or part of the model config.

### Zoom crops on request
`docs/stages/music.md`, "Zooming in" (decided, for a later version), for `extract`, `review` and probably `apply_review`.

### Zoom crops accumulated across stages
`#optional`

Once zoom crops on request exist: the places `extract` zoomed into are the parts of the page that are hard to read, so the first `review` call for a system could get them from the start, with their reasons, and still ask for more; every later `review` and `apply_review` would get all zooms asked for so far, the set growing stage by stage. The caps could then differ, e.g. 3 per system for `extract` and 1 per system after it.

### New and existing voices as separate entries in the schema
`#optional` `#decision`

The project owner (2026-11-13), if models often leave a new voice's description `""` (Gemini 3.1 Pro did in `extract`, 2026-11-13; seen before at least once): the schema itself makes the difference, with one kind of entry for a voice new in the piece, whose description can't be left out, and no id to refer to another voice, and another for a voice that continues, with only its id and no description. The description matters: later calls use the earlier descriptions to tell a new voice from one that continues. The names are a draft. It enlarges the grammar (an `anyOf` per voice entry, `docs/llm.md`, "Claude's limit on schemas"), so it needs the probe again. First see whether the schema's descriptions (`docs/llm.md`, "Descriptions in the schemas") are enough.

### A failed check goes back to the model
`#optional`

`docs/stages/music.md`, `extract` ("Later, perhaps"): in the same call, with the place and the problem, as one more round of the conversation, with a configurable cap. Whether it pays off over `review` seeing the warnings is measured then.

### Nested tuplets
`#format`

A tuplet inside a tuplet, e.g. a triplet inside a quintuplet. Rare outside complex modern music; until then the parser rejects them, and the model raises an issue.

### Beams across bar lines
`#format`

`beamSpan`: MEI's `<beam>` is a container inside a voice in one measure, so a beam reaching into the next measure needs `<beamSpan>`, written at the measure level and pointing to its first and last notes (`@startid`, `@endid`, the list of notes). Beam grouping is musical, beams across bar lines included (`docs/notation.md`, "Musical content and typesetting"), but MEI Basic excludes `beamSpan`, so it would be a deliberate step beyond it (`docs/notation.md`, "MEI"). Cross-staff beams need no span: the notes stay in their voice and point to the other staff (`@staff`). Until then such a beam is split at the bar line.

### Tuplets across bar lines
`#format`

`tupletSpan`: the same as for beams, `<tuplet>` being a container in one measure; `<tupletSpan>` is also excluded from MEI Basic.

### Brackets across stretches
`#format`

Beams, tuplets, grace groups and two-note tremolos must close in the stretch where they open (`docs/notation.md`, "The symbolic format"), so a beam over a bar line, or across a mid-measure bar line or a system break inside a measure, is split, with a format issue. With beams and tuplets across bar lines (their tasks), the format gap report shows how often it matters.

### Nested `mdiv`s
`#format`

`docs/notation.md`, "MEI": a collection of works, each with movements of its own, as an `mdiv` per work with an `mdiv` per movement inside. The metadata's pieces would need a level for works. The main case is a small collection of short pieces, some with short movements; a large anthology is still best transcribed in several projects, by `rasterize`'s page selection.

### Chord symbols and figured bass
`#format`

Letters above the staff naming the harmony (`C`, `Am7`, `G/B`), typical of lead sheets (a melody plus chord symbols: jazz, pop songbooks), and numbers and accidentals under a bass line (`6`, `6/4`, `7`, `♯`) for the continuo player of Baroque music to fill in the chords. MEI has `<harm>` for both (figured bass structured inside it as `<fb>` with `<f>`), and it is in MEI Basic. LilyPond writes them in contexts of their own (`\chordmode`, `\figuremode`), the same kind of construct as lyrics.

### Repeat signs
`#format`

Shorthand telling the player to play again what came just before, without writing it out: the measure repeat (a slash between two dots in an otherwise empty measure, MEI `mRpt`), the two- or four-measure repeat across a bar line (`mRpt2`, `multiRpt`), the beat repeat (`beatRpt`) and the half-measure repeat (`halfmRpt`), long runs often counted above the signs. Common in drum, guitar and bass parts, jazz and pop charts, and orchestral parts; rare in classical piano editions.

### Harp pedals
`#format`

The concert harp's seven pedals, one per note name (D, C, B on the left; E, F, G, A on the right), each setting every string of that name to flat, natural or sharp. Scores show the settings as letters ("D♮ C♯ B♭ …") or as a small diagram (a horizontal line with a short mark above or below it per pedal), and changes wherever the harpist must move a pedal. MEI has `<harpPedal>`, in MEI Basic.

### Percussion staves
`#format`

In scope (§1): unpitched notes, as in orchestral scores from Beethoven's Ninth on (bass drum, cymbals, triangle), on a percussion clef or a one-line staff, which LilyPond writes in a notation of its own (`\drummode`). Until then, format issues.

### Staves with other numbers of lines than five
`#format`

Decided with the two-phase `layout` (the project owner, 2026-12-05; `docs/stages/layout.md`): the model reports each staff's number of lines, and **if any staff hasn't five lines, the stage fails**: the score can't be transcribed. That covers the one-line percussion staves the scope includes (§1, "Percussion staves"), and staves of two or three lines, also used for percussion; tablature is outside the scope anyway. Supporting them would need:
- **`layout`:** code's local search for a staff with the model's number of lines, and its report where it finds another number. A one-line staff is weak evidence for code: any long horizontal stroke matches, with no spacing to check, so code can confirm a line, not a staff. The band drawn for a staff needs a rule for a single line, e.g. a fixed height centred on it.
- **The kind beyond the line count:** a five-line percussion staff looks like a pitched one; only its clef tells them apart, which is `extract`'s reading, not `layout`'s.
- **The lens and the MEI:** the MEI writes every staff with `lines: 5`; the lens has no percussion clef and no unpitched notes (`docs/notation.md`, "The clef").

### Microtonal accidentals
`#format`

Quarter-tone and other microtonal signs. They follow the same rules of duration as sharps and flats (to the end of the measure); the symbolic format has only the five markers, so until then they come back as format issues.

### Older accidental conventions
`#format`

The modern rules (`docs/notation.md`, "The symbolic format") are the only ones at first. Several parts:
- **a model judges which conventions the original probably follows,** from the pages and the metadata (date, edition, style);
- **the code that turns the printed symbols into sounding notes becomes configurable** by convention. It decides the `.ges` attributes of the MEI, and affects e.g. a conversion into LilyPond;
- **optionally, or in addition, a modernized MEI:** generated with the configurable code, it doesn't match the original symbol by symbol but musically, under the modern rules: it has written accidentals the original hasn't, or leaves out some it has, so that it sounds the same as the original read with its old conventions.

### Transposing instruments
`#format`

Instruments written at another pitch than they sound (B♭ clarinet a whole tone lower, horn in F a fifth lower, trumpet in B♭, alto saxophone in E♭), so that in a full score written as the players read it the staves have different key signatures at once (horns traditionally none). Key signatures are per staff already; what is missing is the transposition itself, so that the written pitch can differ from the sounding one: MEI's `@trans.semi` and `@trans.diat` on the staff definition.

### A staff that begins or ends in the middle of a system
`#format`

As in some modern scores that show a staff only where it plays ("cutaway" scores). Until then, format issues.

### Alternative versions of passages
`#format`

Transcribing every alternative the page gives for a passage, e.g. an ossia (an easier version, one for a smaller keyboard, an editor's reading, usually on a small extra staff above a few measures, sometimes in small notes in the main staff; common in virtuoso piano music such as Liszt's), with the text that explains it where there is one, attached to it. **Transcribing and encoding every alternative is musical content; how one is shown is typesetting** (an extra staff, small notes, a footnote) and outside our scope. So:
- **the lens's JSON schema, `extract` and `review`** get a way to write alternatives for a passage, with their texts;
- **both stages get crops of the original showing the alternatives,** and `review` gets a rendering of each version on its own, never mixed;
- **the MEI encodes them all, clearly,** e.g. with `app`, `lem` and `rdg` (MEI also has `<ossia>`, with `oStaff` and `oLayer`; neither is in MEI Basic, so this is a deliberate step beyond it, `docs/notation.md`, "MEI"). The user can then do with them whatever they want: render one, render all with their texts as footnotes, render a second one as an ossia on an extra staff or in small notes. Code handles them with full control, instead of us producing an opinionated output the user has to live with.
- **Until then the lens has no alternatives at all:** the prompts of `extract` and `review` tell the models to transcribe the main text only and to ignore alternatives.

### Lyrics
`#format`

Lines of their own above or below a staff, not in one, with text tokens, durations and invisible rests; the same quoted-text question as in the symbolic format.

### Tempo marks repeated over several staves
`#decision` `#style`

Typesetting: an orchestral score prints the same tempo mark above several groups of staves, and the lens reports each (`docs/notation.md`, "The symbolic format", "Tempo marks"), so the MEI has one `<tempo>` per staff it is printed on, and Verovio draws them all. Whether an engraving shows them all, or only the top one, is a typesetting decision still to make (e.g. an option of `engrave`).

### The MEI header after MEI 6
`docs/stages/analyze.md`, "The metadata": MEI 6 (in feature freeze since 2026) replaces `<composer>`, `<arranger>` and the like with `<creator role="…">` and MARC's roles; the header code follows once it is released.

### Check the edition's description against the MEI 5 guidelines
`#research`

`docs/stages/analyze.md`, "The metadata": the details of the edition's description (`manifestationList/manifestation`), which changed in MEI 5.

### Decide between colour, grayscale and binarized
`#experiment` `#decision`

Page images for the LLM steps, by ablation on the test set (§8.1). The outcome decides whether it becomes an option of `rasterize` or a fixed default (§6, `rasterize`).

### Design the validity check of stages
`#decision`

§5.2: checking recorded input and output hashes against what is stored; when (on opening a project, before a run, ...), and what the app shows and does when a stage is no longer valid.

### Decide what a re-run does with a newer step version
`#decision`

§11. A first idea, not thought through: a re-run follows the pipeline as it was while the inputs match (§5.5), but a stage's step may by then have a newer version that is considered better. When the re-run is started, the app asks the user which to do:
- use the new version in any case; or
- keep the old version's results where the input still matches, and use the new version only where it doesn't.

Keeping an old result means reusing what is stored (§5.5), so no old code has to run for it.

### Decide how pieces are numbered
`#decision`

`docs/stages/engrave.md`, "The MEI view", and the metadata: pieces have numbers on the page, names, or both, and printed numbers aren't always a simple count (a book starting at étude 13, nested pieces with nested numbers, an alternative version of nocturne 5 labelled "5a"). Where nothing is printed, we may or may not want to show a number of our own, e.g. in the MEI view's picker. Until then the picker shows names only ("Untitled" without one).

### Decide how to show the original in `fix_mei`
`#decision`

§6: the edits are made against the score engraved from the MEI, but the original is what they should match. E.g. the score pane switching between the score and the original, which shows the measure of the selected line (its `@facs` zone) on its page.

### Make the engraving look like a commercial edition
`#style` `#owner`

`engrave`'s PDF (`docs/stages/engrave.md`) should look like a good printed edition, not Verovio's defaults.
- **First, the side margins:** far too small. `pageOptions` in `apps/web/src/engrave.ts` sets no margins, so Verovio's defaults apply (5 mm on every side); printed editions have about 15 to 20 mm.
- **The finer details** (spacing, title and headers, system and staff distances, the size of the staves) wait for a long real transcription to judge them on.

### Refine the MEI view by using it
`#owner`

`docs/stages/engrave.md`, "The MEI view": the split, the toolbar, going between the file and the score, tried on real scores rather than judged on paper.

### The format gap report
`docs/project-view.md`, "The menu and its pages": the button in the settings' "Developer" section that downloads it, and the script that groups and counts its issues for analysis.

### Test the installed app on a real Android phone and an iPhone
`#manual-test` `#owner`

Once the app is deployed (§10): back navigation with the app's buttons and the system's back gesture, the wake lock, the image cache, touch in the editors, the status bar's colour.

### Test the desktop app on the project owner's computer
`#manual-test` `#owner`

§3: `npm install`, `npm run desktop`; create a project, run the pipeline with the fake model, then a real one with a key in the secrets file (Settings, "Open the secrets file"), back and forward, quit and start again.

### Try the desktop app's package on macOS and Windows
`#manual-test` `#owner`

`docs/desktop.md`, "Packaging"; the project owner, or someone with those systems: `npm install`, `npm run package:desktop`, install it as `apps/desktop/README.md` says, start it from its icon; check the name in the dock or taskbar and the app switcher, that macOS opens the self-built app without a warning (it is signed ad hoc), and where the data goes.

### Unsigned desktop builds by GitHub Actions
`#optional`

`docs/desktop.md`, "Packaging": builds to download, with the systems' warnings to click past, so that users needn't build the app themselves.

### Rewrite the README
`#docs`

The root `README.md`; the owner wants it written properly, today it is the development notes with the logo on top: what score3ly is and does, with screenshots, how to use it, how to develop it; and badges at the top (version, license, tests passing, and the like). Wording for dropping and adding stages: see "Help".

### Help
`#docs` `#next-release`

Write the user guide as a Markdown file in the repository, and make "Help" in the menu lead to it on GitHub (§5.6). It has to cover deployment (written: `apps/worker/README.md`, to link to) and setting the LLM keys (§10; a service account's key file is set from the file, `npx wrangler secret put NAME -c wrangler.deploy.jsonc < key.json`), and it recommends a model (§7.2). For the desktop version (§3): where things are stored on each platform, with a strong warning that changing those files can invalidate pipelines that already ran. Only makes sense once there is something to explain. Now a placeholder page.
- **Wording to use, here and in the README** (the project owner's, 2026-11-03): *you can drop a stage you added.* That is every manual stage and every extra review; a new project already comes with a standard review, which you didn't add, so you can't drop it. *Reviews, by a model or by you, are added from an Apply review stage.*
- **Runs in the background** (decided 2026-11-03): on a computer, a run goes on while the app's tab or window is in the background (another tab, another window, minimized), in the browser and in the desktop app; only closing it stops the run (and asks first). On a phone, a run only goes on while the app is open and in front: switching apps or locking the screen stops it, and nothing can warn first (the screen is kept on while it runs). **Run picks up where it stopped,** in about a second: what was done is kept, so after an interruption, Run again.

### Try `analyze` on an excerpt that starts or ends mid-page
`#experiment`

§6: systems of another piece at the top or bottom of the selected pages, kept or deleted in `fix_layout`.

### Test the finished pipeline on Kinderscenen
`#experiment`

Test set, once it runs end to end. Among other things: whether `layout` finds the systems and bar lines despite the old paper and decorations, or whether the user would have to fix most pages by hand, the scenario for content boxes (§6, `analyze`).

### Test the extraction on two-note tremolos
`#experiment`

Two notes alternating fast, joined by beams, e.g. the left hand in the first movement of Beethoven's Pathétique, with a score added to the test set for it: the lens writes them as `\repeat tremolo 16 { c32 g32 }`, so the model has to work out the count, and a wrong count is caught by the duration check (a unit test, §12); the task is how often models get it right. If models often miscount, a lens form closer to the page (the printed notes plus the number of strokes, as MEI's `<fTrem>` has them) is the alternative.

### Test the finished pipeline on the two editions of Für Elise
`#experiment`

Test set, for memorization (`docs/evaluation.md`, "Baselines"): where the editions differ, does the extraction follow the page or the famous version?

### Measure the prompt lengths
`#experiment`

When the pipeline is finished: run it on most of the test set with a real model, and get statistics of the prompts' lengths per stage. They decide whether prices that change above a prompt length (Haiku 5.5 above 100,000 tokens, Gemini Pro above 200,000) must be modelled (`docs/llm.md`, "Supported models, prices and the config form").

### Compare reading a straightened system with a slanted one
`#experiment`

Today a page is straightened once, by `skew_analysis`'s decision (§8.4), and `extract`, `review` and `apply_review` get upright crops of that page, whose systems may still lean a little: by the page's leftover angle, and, on a warped scan, by more towards the top or bottom (the Consolations: from −1.05° at the top to −0.50° at the bottom of one page). The two-phase `layout` measures each staff's angle and keeps it in its `layout_staves` outputs (`docs/stages/layout.md`, "Its outputs"), so each system could be cut straightened by its own staves' angle, with one rotation from the rasterized page (the page's angle and the system's together: rotating twice would resample twice and blur more). The question: does a straightened system read better (pitches on the right lines and spaces, fewer misreadings), or does the rotation's blur (bilinear resampling, which spreads a thin line over two rows) cost more than the slant? Faint scans with a slant (Kinderscenen) and warped ones (the Consolations) are where it would show. The same systems, both ways, sent to `extract`, and the readings compared (`docs/evaluation.md`). Only if it helps: straightened crops in `extract` and the stages after it, which changes the crops' recipes, the facsimile zones and the issues' boxes on the pages.

### Compare the symbolic format with plain LilyPond
`#experiment`

`docs/notation.md`, "The symbolic format": the project owner transcribes the page of the manual run (§13) with the symbolic format and compares it with Claude's plain LilyPond from that run, which was good but had a few small mistakes; later, the test set. If the symbolic format does worse, and debugging shows the model struggling with the format, we pivot towards plain LilyPond.

### Pitch guides
`#experiment` `#optional`

If extraction turns out painfully slow: faint labelled lines for the staff lines and ledger-line positions (E4, G4, …, C6) drawn on each crop, so the model reads a label instead of judging a pixel height, its biggest time sink in the manual run (§13). It needs the staff lines detected, which is error-prone, and a wrong detection would make the extraction worse.
- **Revisited** (the project owner, 2026-11-12): even Opus 5.5 still miscounts staff lines now and then ("is this a D or an F?"). Against it: built in code, easily wrong on bad scans of old scores, and wrong guides would make the extraction much worse than none; guides drawn over the ink would have to stand out from it, and in grayscale (colour isn't decided, "Decide between colour, grayscale and binarized") a line on top of a line among other lines hardly can.
- **Proposed shape, to avoid both** (not decided): **a ruler beside the music, never over it.** A narrow white strip added to the left of each stretch crop (stretch crops are short, so the music is never far from it), with a tick at each line and space of each staff, continuing a few ledger positions above and below, labelled by position (lines 1–5 and the spaces, or the pitch names for the clef in effect), not drawn on the ink, so grayscale is enough. The model sees the staff lines run into the ruler, so a ruler that doesn't match them is visible as such.
- **Detection is partly there:** `skew_analysis` finds the staves' lines (`findSkew`, `docs/stages/pages.md`); a ruler needs each staff's five lines measured locally at the stretch's left edge (scanned lines curve), and is drawn only where five evenly spaced lines are found clearly, else that staff gets none.
- **Experiment before building:** take systems where Opus misread a pitch, add rulers to their crops (a script, or by hand), and compare its answers with and without, in a chat as in the manual run (§13).
- **Staves confirmed by the model** (discussed 2026-12-04, the project owner): if `layout` comes to know every staff precisely, with each staff confirmed by the model, the main objection above mostly goes away. Since its second design (2026-12-05, `docs/stages/layout.md`) `layout` stores every staff the model accepted (centre, height, angle), and whether code found it there or kept the model's position. The guides would then be drawn from those staves, not from a detection of their own.
- **Variants to try** (2026-12-04), none decided:
  - **The ruler beside the music** (above). Labelled by position (line 1–5, space 1–4, ledger positions above and below) rather than pitch names: the position doesn't depend on the clef, which code only learns from the model's reading. Its ledger ticks cover notes far above or below the staff.
  - **A faint tint on alternate spaces** of each staff, laid over by multiply so the ink stays black, so that "which line or space" is counted by colour rather than by following a thin line across the crop. The project owner's favourite, but it helps little for notes far above or below the staff.
  - **The tint continued a few ledger positions beyond the staff,** fainter. It covers more of the music.
- **The project owner's favourite, in detail** (2026-12-06): the first and the third space from the top of each staff tinted (between lines 1 and 2, and 3 and 4, counted from the top), the other two left as they are, so the spaces alternate. It shows positions within the staff, and also where the staff begins and ends among the ledger lines of high and low notes.
- **A first experiment** (2026-12-06; scratch files, not committed): stretches of the cello fixture where `extract` and `review` both got pitches wrong and the project owner corrected them in `human_review`. A minimal setup, not `extract`'s: subagents of Claude Code (Opus 5.5) playing the model, each given the system's crop and the stretch's crop (cut as `extract` cuts them, from the page as rasterized), told only "solo cello, bass clef, one sharp, 4/4, mostly sixteenths" (not the piece, which the model may know by heart), and asked only for the pitches (scientific notation, printed accidentals). Three runs per stretch and variant. The guides were drawn on the stretch crop only, from staff lines measured by hand, and explained in the prompt (the ruler: its ticks and labels "line 1" to "line 5", +1 to +3, -1 to -3; the tint: which two spaces), without naming the pitches of the positions.
  - **Picking stretches:** system 12, stretch 2 (A read as F, 8 times) was read correctly in 3 of 3 runs without guides, and system 2, stretch 4 (F for D) inconsistently, so both were dropped. Kept: system 7, stretch 1 (an E with a natural read as C; the last group a third too low, F–G–A for A–B–C) and system 6, stretch 1 (F♯ read as G in a C♯–A–E–F♯ group, twice).
  - **Results** (runs with every pitch right, of 3):

    | | none | tint | ruler | both |
    |---|---|---|---|---|
    | system 7, stretch 1 | 0 | 0 | 2 | 3 |
    | system 6, stretch 1 | 0 | 1 | 0 | 0 |

  - **System 7:** the mistakes reproduced without guides (the E as C in 3 of 3, the last group too low in 2 of 3). The ruler fixed them (2 runs right, the third missed only the E); both together were right every time; the tint alone changed nothing (the same mistakes).
  - **System 6:** no guide helped, and not from miscounting lines: the fourth note of the first group (and of the third) is an F♯ on the fourth line, read as G3 in every run, while the third note of the second group (and of the fourth), an F♯ on the same line, was read as F3 in every run. Measured, the four noteheads' centres are within about a pixel of the line, with a staff space of 19 px: they are placed alike. What differs is the stem: up from the notehead's right side for the ones read as G (beamed above), down from its left side for the ones read right (beamed below). The project owner's hypothesis (2026-12-07): the stem direction trips the model, perhaps through how a vision model's convolutions or patches take in the stem with the notehead. Claude itself judged the stem-down noteheads to sit a little higher, and drew its marks so, which they don't. The other explanation is musical expectation: not yet told apart from the stems, neither tested (e.g. the same notes engraved with stems up and down). Against it as the whole story: system 7's last group, beamed above, was read too low, not too high. For expectation: a baseline run called the group a "C#-A-E-G arpeggio" (an A7 chord). The same pattern as `extract`'s issue 10 in that run ("a courtesy natural, outlining the D7 chord"), where the printed E lost to the expected C. Guides don't fix that; the prompt might (printed position wins over harmony).
  - **Two follow-ups on system 6** (2026-12-07, same setup, three runs each):
    - **A neutral rule in the prompt,** "judge each notehead by where its centre lies against the staff lines, ignoring its stem: the stem's direction, and the side of the notehead it is attached to, don't change where the notehead is": system 6 still wrong in 3 of 3 (G3 both times); system 12, the control, still right in 3 of 3 (no overcompensation, but no help either).
    - **A review of the wrong reading** (G3 for both F♯3s), given the crops and asked to list every note that differs from the print: with the reading as text only, nothing found in 3 of 3; with a Verovio rendering of it as well (stems as in the original: up in the first group, down in the second), nothing found in 3 of 3. One run's remark: "its position and the A7 harmony match A2", the harmony again used as evidence.
    - **So far nothing fixes this note:** not the guides, the rule or a rendering. Whether the cause is the stems or the expected harmony is still open; an engraved test (the same notes with stems up and down, in a harmony that expects F♯ and one that expects G) would tell them apart.
  - **Notehead centres as dots** (2026-12-07, the project owner's idea; same setup): code finds the centre of every round, solid blob of a notehead's size and draws it as a small opaque magenta dot (0.3 staff spaces across) on the stretch crop. The draft (not in the repo): ink by Otsu's threshold; enclosed holes under a quarter of a staff space squared filled (hollow noteheads); a Euclidean distance transform; cores of the ink at least 0.3 staff spaces from the paper (staff lines, stems, ledger lines and slurs have none); cores larger than a notehead's dropped (beams, the clef); each core's centroid weighted by depth. The only parameter is the staff space: from the nearest confirmed staff, the median of the page's staves for blobs far from any. On system 6's stretch it found all 24 noteheads and one dot of the clef. Measured, the four F♯s' centres were within 1.4 px of their line (a staff space of 19 px).
    - **The prompt** said what the dots are; that code doesn't tell noteheads from other such blobs (the model judges); that it can miss noteheads (cue notes, ossias, grace notes, cracked or broken ink in old prints), so a notehead without a dot is judged on its own; and that a dot on a notehead is a strong hint of its centre, to take into account with what the model sees, not a verdict.
    - **Decided for the prompt** (2026-12-10, the project owner): the algorithm that finds the centres is not expected to work on small notes, and the prompt says so. Its templates have one size per score (from the median staff space), so on a small note it may miss the head, its dot may be off the centre or on something beside it, and it may also be right (seen on the Chopin's editorial alternatives, small staves at 64% of the size, 2026-12-10). The prompt words it the same way, with "may": saying that it fails there would bias the model towards a centre elsewhere, even where the dot is right. The prompt names the common uses of small notes: grace notes (appoggiaturas, acciaccaturas, and the grace notes before a trill's end), the runs of a cadenza or fioritura written in small notes, cue notes (another instrument's part, in an orchestral part or a reduction), optional notes and passages (ossias, *ad libitum* or simpler alternatives, notes for an optional instrument or a larger hand, e.g. the Mozart's small half notes), and editorial alternatives or examples in footnotes. Dots on small notes are to be ignored: not taken as right, and not as wrong either; the model reads those notes as if no dots were drawn.
    - **Results:** system 6 right in 3 of 3 (the first aid that fixed it; before, 1 of 15 runs with guides, a rule or nothing); system 12, the control, right in 3 of 3.
    - **System 7 with the dots** (the same day): the dots alone right in only 1 of 3, worse than no aid in a way: the two wrong runs placed every note a third and a step too low, from the first note on (the whole staff anchored wrong), where without aids only some notes were wrong. Dots plus the ruler right in 3 of 3, the runs ignoring the dot on the sharp's middle as not a notehead. So the dots fix judging a notehead against its lines, the ruler fixes knowing which line is which: they answer different mistakes. Not yet tried: system 6 with dots plus the ruler.
    - **All runs so far** (right of 3): system 7: none 0, tint 0, ruler 2, ruler and tint 3, dots 1, dots and ruler 3. System 6: none 0, tint 1, ruler 0, ruler and tint 0, the rule 0, dots 3. System 12: none 3, the rule 3, dots 3.
    - **Dots with the bands:** the dots would need a colour of their own, chosen from the band colour (saturated, far from it in hue, visible on black: green or cyan for magenta bands), drawn opaque after the bands, which multiply; the prompt names both colours. The model can't tell close shades apart (`layout`'s experiments).
    - **Dropping the bands** (2026-12-07, the project owner): even with colours of their own, dots and bands together would make the crops busy, on top of a hard task; the tint alone helped little (0 of 3 on system 7, 1 of 3 on system 6). A clean copy beside the overlay would let them coexist, but costs more and relies on the model matching positions across two images, untested; `extract`'s system crop is already sent clean. The plan for now: **the ruler and the dots**, which add no cost, and only a dot colour in the config. Overlays in `apply_review` too (probably), so that it reads positions as `extract` and `review` do. To watch: a dot inside a hollow notehead must not make it look filled (the prompt says a dot tells nothing about filled or hollow).
  - **Notehead detection on an old print** (2026-12-07; Consolations, first edition, p. 2, the last system: a bilevel scan, heavy ink, a piano system with chords and half notes):
    - **The first draft failed there:** chord noteheads a second or a third apart touch and merged into one core too big for a notehead (dropped); thick parts of sharps, naturals and rests passed as noteheads; half notes whose hole wasn't enclosed (cut by a staff line, or a broken ring) got dots pulled towards the stem. Splitting clusters of up to 2.5 staff spaces at their peaks (at least 0.4 staff spaces deep, 0.8 apart) found the chords' heads but kept the false positives. A second version testing shape (a tilted ellipse that must be all ink, with paper around it, and holes for hollow heads) put dots on beams, bar lines and the scan's tiny holes: dropped. Patching failures one by one doesn't converge.
    - **Staff-line removal** (a draft, `stafflines.ts`, not in the repo; the classic OMR step): each of a staff's five lines followed across the system from the staff's centre, height and angle, in steps of a staff space, taking the row with the most ink near the previous one (scanned lines bend); the lines' thickness the most common length of the vertical runs of ink through their rows (4 px there); at each column the run through the line erased only when no longer than the thickness plus 2 px, so whatever crosses the line (noteheads, stems, accidentals, rests, beams, bar lines, slurs) is kept, line and all. Result: every line gone, bends included, every symbol intact; inside a hollow head on a line the piece of line is erased, so its hole is one piece again. Left: small spurs where a symbol touches a line, and the ledger lines (not staff lines; they would need their own pass, at rows known from the staff).
    - **The first draft on the line-free image** (centres drawn on the original): filled heads found as before, chords included, and fewer false positives (the key signatures' sharps no longer merge with the lines into deep blobs). Hollow heads at first worse: with the line erased, a hole is one piece and larger than the fill limit (0.25 staff spaces squared). With holes up to 0.6 filled (safe now: without the lines, the cells between stems are no longer enclosed), most hollow heads got a dot, **each exactly centred** (the project owner): a filled hole makes the head a solid oval whose deep core is its middle, the stem having none. Hollow heads with a broken ring are missed, not misplaced. Remaining false positives: quarter rests, the clefs' dots, the brace, all easy for a model to judge.
    - **The trade-off to keep:** missing a notehead costs nothing beyond today's reading (the model judges heads without dots on their own); a misplaced dot misleads. So precision over recall.
    - **Ideas not tried:** removing stems and bar lines too, by the same run-length rule turned 90° (horizontal runs no wider than a stem, stacked into a tall stroke); in a hollow head the ring's side that meets the stem is such a stroke too, so removal could open the hole: better to discount those pixels in a shape test than to erase them. Ledger lines at their known rows. The notehead's shape measured from the score itself (second moments of the clearest isolated heads, the median over the page), since heads vary (tilted ovals, near circles, upright ovals, cue notes, whole notes), rather than a fixed template; templates only for hollow heads and touching chords. Tuning by the project owner's eye on several pages (Kinderscenen, Consolations, Für Elise, the cello page, Clair de lune), as for `layout`'s detection.
    - **Template matching** (2026-12-07, `templates.ts`, not in the repo; on the line-free image, centres drawn on the original or, for checking, on the image the matching sees, with the templates' outlines where they matched):
      - **Fat ink:** ink within reach of a point at least 0.15 staff spaces deep. Stems, bar lines, ledger lines, slurs are thinner and drop out of the tests, so a stem neither counts against a head nor pulls its centre.
      - **The page's notehead, measured:** from the clean single heads (cores of a head's size, the fat ink connected to them within 0.8 staff spaces, not touching anything bigger), the second moments give an ellipse; the median over them is the template. On Consolations: 1.45 × 1.05 staff spaces, tilted about 45° (the project owner: the tilt looks right).
      - **Filled template:** the ellipse (inside 0.95) at least 0.9 fat ink, the ring around it (1.2 to 1.6 times) at most 0.25 fat ink (0.35 at first; 0.25 dropped the thick final bar line). At 0.9, 1 and 1.1 times the size. Centre: the centroid of the fat ink inside 1.1 times the fitted ellipse. Finds filled heads and hollow heads whose hole was filled.
      - **Hollow template,** for heads whose hole wasn't filled: first a thin ring around paper, which matched gaps between chord heads, holes in naturals and the clef; with an outer ring like the filled template's (the project owner: otherwise a black square with a hole would match) those went, but it still didn't fit the typesetting. Now (the project owner's idea) **the ellipse with a slit taken out along its long axis** (half the short semi-axis wide, 0.7 of the long one each way): the slit at most 0.3 ink, the rest at least 0.8, the outer ring at most 0.25 fat ink. Engraved hollow heads have thick sides and a narrow slit. It found the hollow heads the ring missed (measures 3, 6, the final chord), each centred in its slit.
      - **Result on the system:** nearly every head found, filled and hollow, chords included, with centres the project owner judged nearly perfect; rests, sharps, clefs, the brace and bar lines no longer match. Remaining false positives: letters of "poco" (a hole and a solid outline, like a filled-in head), which don't worry the project owner.
      - **Speed:** 5 s for the system with the filled template; 40 s with the slit template tried at every pixel (a coarse grid refined around the best positions would cut it).
    - **Ledger-line removal** (`stafflines.ts` with `LEDGERS`): rows at whole staff spaces above the top line and below the bottom one (up to 6, following the staff's lines), each with small offsets; stretches with ink on the row or a pixel off it (scanned ledger lines aren't straight), 1.2 to 4 staff spaces long, crossed by something taller than half a staff space (a ledger line always carries a note); in them the thin runs through the row erased, up to twice a staff line's thickness (here ledger lines were 6 px, the staff lines 4). Earlier tries: a wider tolerance chopped flat slurs and hairpins and joined neighbours into stretches too long; the staff lines' own limit left the heavier ledger lines. Result: most ledger lines gone, the heads on them intact; a few remain, and a long slur and a hairpin got small gaps where they ran along a ledger row crossed by a stem. On the matching: little change on this system (the final chord's third hollow head gained, the bass's lowest final note lost, its outline changed); it would matter more with many notes on ledger lines.
    - **The masked sweep** (2026-12-07, the project owner's idea; `MASK` in `templates.ts`): one sweep, row by row from the top and left to right; a head found is kept at once (the best position of either template within 0.35 staff spaces) and its ellipse marked, and marked ink no longer counts in the outer ring of heads found after it (notes don't count as ink around other notes). On the system without staff and ledger lines: one head more (a chord's inner head in measure 6, its neighbours above no longer counting), none lost, no false head beside a real one; 14 s instead of 40. Only heads above and to the left are discounted; a second pass with all of the first pass's heads masked would remove that. To keep in mind, but it needs much more testing before production (the project owner).
    - **Ideas not yet tried:** ignoring tall vertical strokes in the tests (a mask, not erasing: thick bar lines and heavy stems in the rings, stems near the slit); a test for text (blobs of a height in a row on a baseline), if it's ever needed.
    - **One template for every head?** (2026-12-07; we detect note or not, and the centre, never the duration, so a template needn't tell filled from hollow). The project owner's three options for hollow heads on a line, by increasing risk of false positives: (1) a third template, the slit with a horizontal band of ink across it; (2) the slit template with a horizontal band through the slit's centre where anything goes; (3) a single template, the slit template with its slit a don't-care zone. Tried:
      - **A single template with a wide don't-care middle** (inside 0.55 of the ellipse; my variant of 3): at 80% ink in the band it lost five hollow heads whose holes are wider than the middle and matched the final bar line, the brace, a key signature's sharp, a beam end; at 70% it found every head but with about 36 false positives (bar line and brace many times, clefs, sharps, beam ends, letters). With the middle ignored, a thick piece of ink looks like a head.
      - **Option 3 as stated** (the slit template alone, the slit don't-care, nothing else changed): every head of the two templates kept and centred, the bass's lowest final note gained, two letters of "poco" fewer, but six new false positives, all thick strokes (the final bar line three times, the brace, the treble clef, a key signature's sharp; a beam end).
      - **Option 2** (two templates; in the slit, a horizontal band 0.3 staff spaces high through the centre left out): exactly one change, the bass's lowest final note found, centred; nothing lost, no new false positive. **Kept** (the project owner: the two templates work best).
      - **Diagnosis of the misses by placing the template by hand** (`PROBE` in `templates.ts`: the best placement near a point whatever the limits, each measure against its limit, and a picture of the template's zones on the image): the bass's lowest final note failed on the slit (37% ink: ink across its hole, a ledger line's remnant or the broken outline), now fixed by option 2; the treble's lowest final note (body 74%) and the middle head of the first beat of measure 6, treble (body 78%) fail because their holes are longer and wider than the slit, the paper beside and beyond it counting against the body. A matter of fitting the slit to the page, not of the method.
    - **The method as it stands** (the project owner, 2026-12-07: sound enough; the two templates work best). On a system crop with the staves known:
      1. Remove the staff lines (followed column by column; thin runs only), then the ledger lines (rows at whole staff spaces beyond the staff, straight stretches crossed by a head or stem, runs up to twice a staff line's thickness).
      2. Ink by Otsu; a copy with holes up to 0.6 staff spaces squared filled; fat ink (within reach of a point at least 0.15 staff spaces deep) on the filled copy.
      3. The page's notehead ellipse, measured: second moments of clean single heads, the median.
      4. **Filled template:** the ellipse at least 0.9 fat ink, its outer ring (1.2 to 1.6) at most 0.25 fat ink; centre the centroid of the fat ink inside 1.1 times the fit.
      5. **Slit template**, on the unfilled copy: the ellipse with a slit along its long axis, the slit at most 0.3 ink except a horizontal band through the centre (a line's place) where anything goes, the rest of the ellipse at least 0.8 ink, the outer ring at most 0.25 fat ink; centre the template's position.
      6. Three sizes each (0.9, 1, 1.1); one match per head, the best.
      On the Consolations system: every head but two found, each centred (the project owner: nearly perfect, centres included); false positives only letters of "poco" (not a worry).
    - **What's missing before using it: automating the template and the thresholds** (the project owner). Everything was tuned on one system, by trial and error and the project owner's and Claude's judgement. Parameters:
      - **The size:** from the staff space (done).
      - **The horizontal band's height:** from the measured thickness of the staff lines and of the ledger lines.
      - **The ellipse's tilt and eccentricity:** measured already from clean heads; to check that the measurement is robust on other pages.
      - **The slit:** better an inner ellipse of its own shape than a rectangle (the project owner): it would fit an engraved hole better, reach the 80% more easily, and catch the two half notes missed. Its shape (length, width, tilt) measured from the page's clean hollow heads, as the head's ellipse is from the filled ones.
      - **The thresholds** (0.9 and 0.25 for filled heads; 0.3, 0.8 and 0.25 for hollow ones; the sizes tried; the fat-ink depth; the hole-filling limit): to be set by a method, not by eye; how is open.
      - **Then:** run it on many pages (the test set) and look at the overlays quickly; the eye tuning only as a check.
    - **Angles relative to the staves, templates turned per staff, measured on the full page** (decided 2026-12-08, the project owner; replaces "rotating the templates with the staves"):
      - **Measuring:** each seed head's tilt, and each hole's, is measured relative to the angle of the nearest staff (its measured angle minus the staff's); the medians are taken of those. So staves and systems that aren't parallel, on a page or across pages, don't distort the template.
      - **Matching:** each staff's templates (head, slit, rings, the horizontal band) are turned by that staff's angle, as `layout` stored it.
      - **Always measured on the full page** (every system of it), never on the system being matched alone; in production perhaps on several or all pages of the score.
      - **No image is rotated for detection:** it works on the image's own pixels, so faint lines and thin strokes aren't blurred.
      - **The rulers** go on both sides of the stretch crop, each tick at its line's height at that edge (from the staff's centre, height and angle), so a slanted staff's line runs from a tick on the left to its partner on the right.
      - **Rotating the crops the model sees** stays a separate, open question (the task "Compare reading a straightened system with a slanted one"); a crop turned by its system's mean angle still leaves each staff a little slanted, which the two rulers handle.
      - In the drafts since 2026-12-08: `fast.ts` takes the staves (`STAVES`), measures tilts relative to the nearest staff and turns each staff's templates by its angle; `run-page.py` passes the staves and always measures on all systems of the page. On Consolations (staves at 0.34° and 0.44°) the same 86 heads, none moved more than 1.4 px; Kinderscenen (−0.48°) unchanged.
    - **The plan for tuning automatically** (2026-12-07, proposed by Claude): two kinds of parameters.
      - **Measured on each page, every time** (the templates' shapes): the size from the staff space; the horizontal band's height from the measured thickness of the staff lines and the ledger lines; the head's ellipse (tilt, eccentricity) from the clean filled heads, as now; the slit as an inner ellipse measured from the holes of the clean hollow heads (after line removal, the white region enclosed in a head that passes the outer-ring test; its second moments give length, width, tilt). **Bootstrapping:** a strict first pass finds only unmistakable heads; the shapes are measured from them, the templates rebuilt, and the matching run again (one or two rounds). A page with too few clean hollow heads gets a default slit, relative to the head.
      - **Thresholds fixed once, but relative to the page:** each limit a distance from how the page's own clean heads score (the slit's ink limit the seeds' median plus a margin, and so on), so a heavy old print and a crisp engraving get their own limits. What is tuned is a few global multipliers (5 to 8), once, on labelled data, by a plain grid or random search (needs a system to take under a second).
      - **Labelled data:** synthetic pages, MEI rendered by Verovio (each head's exact position known) in several music fonts (Leipzig, Bravura, Leland, Petaluma, Gootville), resolutions and slight rotations, degraded (blur, ink spread, binarization, broken strokes, noise): good for modern engravings, rough for old prints. Real pages labelled by hand: a few systems of the test set, one per edition, each head clicked once (a small tool, about an hour's work), to check that what was tuned on synthetic pages holds. Public datasets (DeepScores' notehead boxes on synthetic engravings, MUSCIMA++ on handwriting) if ever needed; their licences to check.
      - **The objective,** following the trade-off chosen (precision over recall): a misplaced centre costs most, a missed head little (the model reads it as today), a false positive on a non-note a little (the model judges it); so centre error first, then recall, then false positives.
      - **Order:** make it fast; the slit as a measured ellipse; relative limits; the synthetic set and a few hand-labelled systems; the search for the multipliers; then the overlays on the whole test set, judged by eye as a check.
    - **Speed** (2026-12-08; `fast.ts` in the experiment's folder; the Consolations system, 2200 × 620 px, without staff and ledger lines; every version checked to give exactly the old method's 82 centres):
      - **The old method:** 27 to 39 s for the matching (the machine's load varies), nearly all of it the slit template, tried at every paper pixel. Line removal 0.55 s before it, the same in every version.
      - **Counting by rows (1):** every template zone stored as its rows' runs; the ink in a run one subtraction of running counts along the image row (computed once for the ink and once for the fat ink). A test costs about one subtraction per row of the template instead of one look per pixel; the result exactly the same.
      - **Stopping early (4):** a zone counted run by run, stopped as soon as its limit can't be met (a zone that must be mostly ink: even if all its remaining pixels were ink; one that may hold little: once it holds too much). Can't lose a head.
      - **Once per system (5):** line removal, the distance transform and the matching run on the system; each stretch crop takes its dots from the system's list (stretch crops overlap by half a stretch on each side).
      - **1 + 4 + 5:** the matching 0.7 to 1.1 s (filled 0.07 s, slit 0.65 to 1.1 s), the whole run 1.1 to 1.8 s: about 20 to 50 times faster.
      - **The safe position filter** (on top of 1 + 4 + 5): a position is tested only where the slit template could pass, by bounds derived from its own limits: its body must be at least 0.8 ink, so if the nearest ink is farther than d, all body pixels within d are paper; d_ink is the smallest d leaving fewer than 0.8 of the body farther out (7.8 px here); the same for the slit's 0.7 paper and the nearest paper (7.2 px; not applied near the image's edges, outside counting as paper); the larger bound of the three sizes. Two distance maps (nearest ink, nearest paper), computed once (0.21 to 0.27 s). It skipped 70% of the positions (403,000 tested of 1,364,000: pure background and the inside of large ink); the slit template 0.45 to 0.58 s including the maps; **the whole run about 1.05 s**, most of what's left the preparation no change touched (threshold, hole filling, distance transform, fat ink, measuring the page's head). The filled template was already limited to deep cores.
      - **Coarse to fine (3, not kept for now):** the slit template every 2 px with 0.1 more slack on each limit, refined pixel by pixel within 2 px of each position passing that: on 1 + 4 + 5 the matching 0.33 s instead of 0.7 to 1.0 (343,000 positions), the same result here, but not safe: a head passing narrowly at an odd pixel, with all its even-pixel neighbours failing by more than the slack, would be lost. A quick check at a few points of the outline was dropped for the same reason (a crack or a wide hole under a few points loses a head that passes as a whole).
      - **A fix found on the way:** the slit template had been tried only where the centre pixel is paper, a rule from its first version that contradicts the horizontal band: a hollow head with a line through its middle has ink exactly there. Dropped (no change on this system, where ledger removal had left no such head).
    - **The slit measured from the page** (2026-12-08, `HOLE_MEASURED` in `fast.ts`): the slit an inner ellipse, measured from the holes of the page's clean hollow heads (those the filled template found because their hole was filled: inside the fitted head, pixels that are paper on the image but ink after hole filling, at least 0.03 staff spaces squared; each hole's second moments, the median over the holes, its semi-axes as shares of the head's). Inside 0.9 of the hole ellipse is the slit, outside 1.1 the body, the edge between ignored; the horizontal band stays out of the slit. Fewer than 3 holes: the rectangle. On Consolations: 28 holes, semi-axes 0.92 and 0.32 of the head's, tilt 49.6° (the head's 45.2°); three hollow heads more found (both half notes missed before, and the upper hollow head of measure 2's bass), none lost, no false positive; five hollow heads moved by 1 to 2 px.
    - **Passes with the heads found masked** (2026-12-08, `PASSES` in `fast.ts`; the masked sweep made order-independent): pass 1 is the method as it was; then all its heads are masked at once (each ellipse at 1.1 times the fit) in a second set of running counts of the fat ink (a copy of the first; only the rows a masked head covers are recounted), which the outer-ring tests read; pass 2 tries both templates only where an outer ring can reach a masked head, and not inside one; new heads are masked in turn, until a pass finds nothing. Pass 1's heads stay as they are; what later passes find is due to masking alone. On Consolations: pass 2 found exactly the missing inner head of the chord in measure 6, nothing else; pass 3 nothing; 0.18 s for the passes. With the measured slit: **86 heads, every note of the system found**; false positives only letters of "poco". The project owner: nearly perfect. **Colours while experimenting** (the project owner): pass 1 filled heads magenta, pass 1 hollow heads cyan, pass 2 and later green (production will have one colour).
    - **Three more systems** (2026-12-08; staves found by the staves script, line and ledger removal, the method with the filter, the measured slit and the passes; the templates not yet rotated with the staves):
      - **Clair de lune** (Mutopia, p. 2, system 3; a clean engraving, 18.7 px per staff space): every head found and centred, no false positive (the project owner: perfect; Claude had wrongly counted four sixteenths as missed). 0.21 s line removal, 0.73 s matching.
      - **Für Elise** (Leipzig, p. 2, system 3; a scan at 37.6 px per staff space): with the template measured on the system, most heads found and centred, but many sixteenth rests matched the filled template; two high notes with ledger lines missed (one cut off by too tight a crop). The slit measured from "holes" that were rests, sharps and flags (too round, their centres 0.28 staff spaces off the heads'): harmless there (no hollow heads), but the hole measurement must check that a hole lies in a head. 0.43 s line removal, 2.99 s matching.
      - **Kinderscenen** (first edition, p. 3, system 2; a low-resolution scan, 9.5 px per staff space): pass 1 found nearly every filled head; **pass 2's 11 heads were all false, on beams**: once the heads at a beam's ends are masked, a short stretch of a double beam (as thick as a head at that resolution) passes the filled template, the risk of masking we expected. Needs a guard (e.g. rejecting heads on a long thick stroke, the stroke test). No clean hollow head, so the rectangle slit; the half note of measure 3 missed. 0.13 s line removal, 0.31 s matching.
    - **The templates measured on all systems of the page** (2026-12-08, the project owner; in production perhaps on all pages; `TEMPLATE_OUT`/`TEMPLATE_IN` in `fast.ts`, `run-page.py`): every staff the staves script found, lines and ledger lines removed, the head and the slit measured there, then used on the system. Für Elise: 311 seeds instead of 69, the head 1.50 × 1.07 staff spaces instead of 1.46 × 1.01, tilt 34.7° instead of 32.0°; **the sixteenth rests nearly all gone** (one left); the two high notes with ledger lines still missed; the slit still measured from false holes. Kinderscenen: 200 seeds, the same shape; only one clean hollow head on the page, so the rectangle slit again; pass 2's false heads on beams unchanged (masking, not measurement). Measuring took 0.75 + 0.90 s (Kinderscenen), 2.6 + 10.1 s (Für Elise at full size; lines + measuring), once per page or for all pages.
    - **Resolution** (2026-12-08): Für Elise at half size (18.9 px per staff space, the templates measured on the page at that size): one head fewer (41 of 42: the first eighth of measure 4), the centres within a median of 1.5 px and at most 3.8 px of the full-size ones (at full size; at most 0.1 staff spaces); no visible degradation, and 3 to 4 times faster (measuring 0.83 + 2.45 s, the system 0.28 + 0.82 s). Scaling every page to a standard staff space (about 20 px) before detection looks worth it.
    - **Since 2026-12-09:** vertical strokes are out of the algorithm (kept for later, `VSTROKES`; see "Notehead detection on Kinderscenen"), beams stay. When too few holes are measured, the slit falls back to default proportions (semi-axes 0.8 and 0.3 of the head's, the head's tilt), not the rectangle; `HOLE_FORCE` sets it by hand.
    - **The edge test** (2026-12-09, `EDGE`, the idea of testing roundness): from the fitted centre, in 16 directions around the template's ellipse, the ink (holes filled) is followed outwards until it turns to paper; a direction agrees when that happens between 0.8 and 1.25 of the ellipse's radius there; at least 12 must agree (for the slit template the walk starts beyond the hole). Results: Kinderscenen, the last 4 false heads on beams gone, no real head lost; Für Elise unchanged at 12 (the rest goes at 13, the flag at 14); Clair de lune unchanged; **Consolations loses a real head** (one of a chord's two heads a second apart, side by side, with a ledger line: its neighbour takes too many directions). Not kept as it is; ideas: count a direction as agreeing when the ink running on is another head already found (after the passes), or allow more directions on the side where a neighbour sits.
    - **The hole measurement checked** (2026-12-09, `HOLEV` in `fast.ts`, levels that add up, run on the four systems at 20 px per staff space; level 0 is the measurement as it was). What the holes were before: on Clair de lune, 12 of 22 were the pocket of paper enclosed between two touching chord heads a second apart and their stem (12 to 24 px, off the fit's centre by 7 to 8 px), and the 10 real ones came from only 5 dotted half notes (each counted two or three times: the duplicate check compared the centroid of the part inside the fit, which moves with the fit); the median, 0.31 × 0.18 of the head, was neither. On Für Elise (no hollow heads in the whole score, the project owner) all were false: sixteenth rests' pockets, the loop of the "e" in "Ped.".
      1. **Each filled region measured whole and once** (labelled at the hole filling, its own moments, with the fit whose centre is nearest): duplicates gone; alone, a mixture still (spreads 0.8 to 2.8).
      2. **The hole belongs to the fit:** its centre within 0.3 of the ellipse's radius from the fit's centre (the chord pockets fail), and all of it inside the fitted ellipse. At first inside 0.85 of it, which rejected most of Consolations' real holes, long slits reaching 0.92 of the head's length (and lost it up to 12 hollow heads); 1.0 since (level 6).
      3. **At least 10% of the fitted ellipse's area** (real holes here 22 to 30%, the pockets 3 to 5%).
      4. **Fewer than 3 holes: a bootstrap,** the hollow heads found with the default slit, the paper inside each (connected to the paper nearest its centre, within 0.85 of its ellipse) measured with the same rules: Kinderscenen, whose holes aren't enclosed (cracks), 4 holes, 0.89 × 0.38.
      5. **The holes must agree** (interquartile range over median at most 0.3 for each semi-axis, else the default): never triggered here; false holes of one kind agree with each other (Für Elise's rests did).
      6. **A ring of ink around the hole** (level 7): in 16 directions from the fit's centre, past the hole's paper, ink must start before 0.95 of the ellipse and end between 0.8 and 1.25 of it, in at least 12; also for the bootstrap's holes. The rests' pockets have 8 of 16.
      - **Results with all of them** (semi-axes as shares of the head's): Kinderscenen 0.89 × 0.38 (bootstrap, 4 holes); Clair de lune 0.92 × 0.40 (5 holes, spreads 0.02 and 0.00; same 44 heads); Consolations 0.90 × 0.36 (12 holes, against 0.92 × 0.34 from 58 holes of mixed kinds before; same 86 heads); Für Elise the default (2 holes left, both "e" loops of "Ped."; the bootstrap finds no hollow head), so the 8 sixteenth rests the false slit had matched as hollow heads (at levels 3 to 6) are gone. The three real measurements agree closely: a better default than 0.8 × 0.3 would be about 0.9 × 0.38.
      - **Left open:** Für Elise reaches the default only narrowly: a page with three or more "Ped." marks would let their loops set the slit (a text test, or a larger minimum of holes, would help). Kinderscenen's measured slit matches the treble clef's loop as a hollow head (a matching problem, not a measurement one).
    - **Staff lines kept and masked instead of removed** (2026-12-09, `LINES`/`LINEMASK`, being worked on): the slit template without its horizontal band, a line's pixels inside its hole counting as paper. **To remember** (the project owner): the horizontal band may have to come back, always or in some cases, because not every staff is always detected (a line the mask doesn't know about would then count as ink in the hole); how to reconcile the two is open.
      - **The mask is row-based:** a line's pixels are the ink within its own rows, taken from the columns where it runs alone and carried across where it merges with a head or a stem. The first, run-based mask (only the columns where the line is alone) missed a ledger crossing a slanted hole, which merges with the ring on either side of the hole (a Consolations half note on a ledger, lost with the mask though found with removal). With the row-based mask that note is found again; four false hollow heads came with it on Consolations, each where a ledger runs between two touching chord heads (the masked ledger reads as the hole between them).
      - **Ledger detection made strict** (`STRICT_LEDGERS` in `stafflines.ts`; ledgers are only looked for within 6 staff spaces of a detected staff, along rows that follow its lines; one is kept only if something taller than half a staff space crosses it, decided: a ledger nothing crosses carries no notehead and doesn't matter). The old detection took any stretch with ink on a row or a pixel off it, 1.2 to 4 staff spaces long: the feet of "Ped." marks, pedal stars, a clef's curl, slurs, hairpins and ties all passed. Now, step by step:
        1. **Clean columns agree:** the columns where the ledger runs alone (runs at most max(twice a staff line, 0.3 staff spaces): Clair de lune's ledgers are 5 px against staff lines of 2 at 20 px per staff space, and twice a staff line missed nearly all of them) have lengths within max(1.5 px, 20%) of their median and middles within max(1 px, 0.05 staff spaces) of a straight line; at least 80% of the clean columns agree, and those add up to at least 0.35 staff spaces (0.5 missed ledgers shortened beside an accidental, e.g. a C-flat's ledger with 7 such columns against 10 needed; 0.35 added only real ledgers, and one false one that step 5 removes). Removed "Ped." and the stars.
        2. **The stroke followed:** beyond the stretch in both directions, column by column, through thin runs whose middle moves at most 1.5 px per column, through merges (heads, stems) for up to 1.6 staff spaces, to paper. Judged whole: at most 4 staff spaces long (hairpins and long slurs run on and fail; before, a slanted line was cut into short pieces, one per row tried, each judged alone, so parts of one hairpin were kept and parts not).
        3. **Parallel to its staff, as a drift:** the difference between its two ends' distances to the staff at most 0.15 staff spaces (decided, the project owner: a tolerance in pixels, not an angle; a hand places each end a few pixels off, which tilts a short ledger a lot and a long one little; Für Elise's real single-note ledgers drift 1.7 to 2.3 px at 20 px per staff space, about 3 to 4°, and a first limit of 1.5 px lost them).
        4. **Straight as a whole:** every followed column's middle within max(1.5 px, 0.08 staff spaces) of the straight-line fit. Removed ties and slur arcs whose ends sit at the same height (they passed the drift).
        5. **Its band covered by ink** (the project owner's idea: what crosses a ledger can only add ink): the band of the fit and the median thickness, crossings included, at least 90% ink, and every column at least half, leaving out two columns at each end (ledgers taper there; with them, real ledgers failed). Removed exactly the remaining text: the tops of "pp", "p" and "animant" on Clair de lune, whose hills leave holes in the band.
      - **Result** (the four pages at 20 px per staff space, checked by eye): no false ledger left that we saw (the hairpins on Kinderscenen are gone too). Still missed: a few real ledgers on Kinderscenen (under notes between the staves; not yet looked into). The heads found barely change; Clair de lune loses a false filled head on a "p".
    - **Heads don't share their body's ink** (decided 2026-12-10, the project owner; `BODYFREE` in `fast.ts`): real noteheads touch, at most with a hair-thin overlap at the edge, but never truly intersect. With the line mask, five false hollow heads on Consolations' last system sat in the gap between two stacked heads with a staff or ledger line between them (the masked line read as the hole, the neighbours' edges as the body), all found in a later pass. So from pass 2 on, a template's body counts only ink that no head found before uses (each found head's ellipse inside 0.95). Considered and rejected: resolving overlaps afterwards by comparing the heads' scores. The outcomes compared are "only A" and "only B", so a head's score must not depend on the other; a pass-2 head that only passes thanks to a pass-1 head's ink would look fine beside it and is nothing alone. Results at 20 px per staff space: Consolations loses those five and the false hollow head in a quarter rest's curl, no real head; Für Elise loses nine false hollow heads of later passes (from the false slit the "Ped." loops give it); Kinderscenen and Clair de lune unchanged.
    - **To do: a note in the docs** (when this goes into them; the project owner): heads found in the same pass can still share ink. An example of a false head from it: two half notes close together on a diagonal, where the place they come close looks like a third head, the real heads' holes satisfying its edge test. Left alone for now (rare, and these are hints for the model, not decisions).
    - **No hole filling** (2026-12-10, `NOFILL`): hole filling dates from the first draft, which had only a filled detector (a half note with a closed ring then matched it). With the slit template it mostly made false heads: every small enclosed pocket became fat ink. Without it (the templates measured again the same way), at 20 px per staff space, only false heads go: Clair de lune's two on "p"s, Consolations' on the "p" of "poco" (its two "o"s stay, now as hollow heads), and on Kinderscenen page 5 the head on a sharp and two on short pieces of beam; Kinderscenen p. 3 and Für Elise unchanged. On page 5 with its third system's two staves removed (a staff the detection misses, simulated), the treble chord of two half notes (a C and an E, in spaces) is found again: with filling, the unmasked lines had closed pockets around the chord (between the heads, a natural and the lines), filled, which put 34 to 42% fat ink in the heads' outer rings (25% allowed). One half note is lost there instead: one a ledger crosses, which filling had turned into a filled head.
    - **The horizontal band where no staff is known** (2026-12-10, `BAND_FAR`): farther than 4 staff spaces from every detected staff's top or bottom line, the slit template keeps its horizontal band. On page 5 without the third system's staves, that brings the lost half note back, and nothing else changes; with all staves known, and on the four systems, nothing changes at all.
    - **The hole tilted like the head** (2026-12-10, `HOLEV=8`): a hole's tilt within 15° of the head's (both relative to the staff). Real holes measured 2 to 4° off; Für Elise's "Ped." loops 32°. Für Elise now gets the default slit, and its nine remaining false hollow heads (eight sixteenth rests, a clef's loop) are gone; the other three unchanged.
    - **Pages scaled to a standard staff space** (2026-12-10; `run-page.py` with the scale `auto`, `TARGET_SP`, 20 px by default, from the median height of the page's staves).
    - **Round holes** (2026-12-10, `ROUND` in `fast.ts`; the project owner: the false holes aren't round, as an ellipse is, but have straight stretches and pointed corners): measured on every hole kept in the test set (10 scores). First a bug it showed: the bootstrap's flood ran on the image without the lines, so inside the ellipse it ran along a line through the ring's ink, and a hole on a line came out as a cross; now a line's pixels stay only in columns with the hole's paper right above or below the line. The measures leave the line rows out (the hole's rows on a line interpolated for the fit only). `iou`, the hole against the ellipse of its own moments, doesn't separate: false holes up to 0.82, real ones from 0.71 (lens-shaped holes, holes stepped by a line). `sym`, the share of the hole's pixels whose mirror through its centre is in the hole too, separates better: an ellipse, a lens or an S passes, a triangle (a flag's loop on Für Elise Leipzig) or the pocket between two blobs doesn't. All 15 false holes seen score 0.83 or less (the highest, Chopin's treble clef loop); 4 real ones too (0.77 to 0.83), plus one unclear (Mozart p. 1, a dotted staff); above 0.84 all looked real. In the code since (2026-12-10, the project owner) with the cut at 0.85 (`HOLEV=9`, `SYM_MIN`; `run-score.py` uses it), not 0.84: no hole scores 0.85 and one (real) 0.84, so any cut from 0.835 to 0.855 splits them the same. With the cut, measured at 0.84: Für Elise Leipzig keeps 1 hole of 4 (its treble clef's lower loop, 0.90) and Chopin 2 of 3, both then the default slit; Bach, Villa-Lobos, Debussy, Kinderscenen unchanged or nearly; Liszt 70 to 62 holes, the slit 0.85 x 0.33 to 0.86 x 0.32.
    - **Für Elise has no hollow heads** (2026-12-10, the project owner): neither half nor whole notes, in the Leipzig edition and most likely the first edition. So there the ideal hole measurement finds no hole and the ideal slit matches nothing: a test case for both. Now: Leipzig's measurement keeps 1 hole (its treble clef's lower loop), so the default slit, which still finds 8 hollow heads, all false (4 loops of a 16th note's flag, 3 eighth rests, a "Ped." star); before the symmetry cut, its slit was measured from 4 false holes (0.68 x 0.57 of the head) and found 212, all false (eighth rests above all). The first edition: no hole kept, the default slit, 82 hollow heads; 16 of them looked at (every fifth), all false: accidentals above all (the sharps and naturals, at about 9.5 px per staff space in the scan), the loop of "Ped.", a repeat's bar line, stems. Its staff detection: 50 of 52 staves found; on p. 30 and p. 32 the treble staff of the second system is missed (on p. 32 under an 8va), and on p. 30 the fourth staff is found only in the second pass.
    - **The test set's hollow heads** (2026-12-10, the project owner), for judging the slit and the hole measurement: Für Elise (both editions) none (above). Bach: only the 3 whole notes of the last measure, no half notes; its whole notes look exactly as a half note's head would, so the default template fits them. Chopin: several half notes, almost all on the bass staff, and 6 whole notes in the last measure. Mozart: several whole notes, only 3 half notes, 2 of them small notes of optional parts, so 1 of normal size; its whole notes' heads and holes are rounder, and tilted the other way (elongated from top left to bottom right). **Whole notes** may need a template of their own (see the to-do below).
    - **A bug in the ledgers' mask** (fixed 2026-12-10, `stafflines.ts`, `markBand`): a ledger's band (its top and bottom row, copied from its clean columns to the others) was measured again at the row tried, not where the detection had found the ledger; a pixel off, `run()`'s pixel of tolerance reached a stem or a head touching the ledger, and that whole run's height was copied to the ledger's width, masking whole heads (Chopin p. 2, the chord at 451, 31), which then passed the slit. Now the band comes from the runs the detection accepted. On the Chopin: 137 hollow heads to 134; that head is no longer hollow, but not found at all either (its filled template's ring, 0.29, now sees the stem and the head above, which the bad mask had hidden). **The filled chord heads found as hollow have two other causes** (looked at with the lines and heads drawn, 4 on p. 2): three (1220, 2523; 910, 59; 1286, 2536) are real filled heads with a ledger through their middle, masked rightly: the ledgers are thick here (about 5 to 6 px of mask against the staff lines' 3), the default slit thin (about 3 px), so the line covers most of the slit, which then reads as paper (likely; how much of the slit it covers not yet measured). The fourth (1446, 2564, inside the staff) is no head at all: it is centred on a staff line between two real heads a second apart, the line along its slit and the two heads' halves as its body. **That one matters most** (the project owner): it tells the model, confidently, that a note is where none is, and a model reading the crops (as Claude did here, taking it for a real head) believes it. The same kind as the false head between two half notes on a diagonal (below). **And many chord heads aren't found at all:** beside 1220, 2523 and 1286, 2536, the chord's neighbouring heads have no head, filled or hollow; not yet looked into. Neither addressed yet.
    - **The edge test in the algorithm** (2026-12-10, the project owner): its best version, `EDGE3` (during the matching; at least 75% of the counted directions agree; a direction whose ink runs on into a head from an earlier pass, a line's row or a stem isn't counted), is now part of `run-score.py`'s matching. It had been tried on 2026-12-09 and never decided on (the first version lost a real chord head on Consolations; `EDGE3` lost none and removed a few false heads), and `run-score.py` was written without it. Bach: 669 heads to 667.
    - **Clusters of touching heads** (2026-12-11, `CLUSTERS` in `fast.ts`, the project owner's request; on in `run-score.py`, `RS_CLUSTERS=0` leaves them out): pass 1 collects candidates that pass everything but the ring (up to 0.6) or the edge test; when the passes find nothing more, candidates within reach of each other's ring form clusters, and each cluster's subsets are judged as outcomes (no two bodies overlapping beyond 5%, none on a head found, each member passing the ring with the others' ellipses discounted and the edge test with them as excuses); the valid subset with the most members wins, and the passes go on from it (at most 3 rounds). **Results on the whole test set** (2026-12-11, two full runs, with and without clusters): 326 heads added, none removed (Bach 6, Für Elise first edition 44, Leipzig 7, Bendel 14, Chopin 57, Clair de lune 0, Consolations 109, Mozart 0, Kinderscenen 33, Villa-Lobos 56). Judged by eye on samples: **real chord heads gained** where two or three heads are stacked in one blob (the Chopin's added filled heads nearly all real; Villa-Lobos's filled ones mostly; Consolations about a third); **but many false heads, in chains along thick strokes:** beams the beam detection misses (Bach's 6, many of Consolations', Kinderscenen's), thick bar lines of repeats (Kinderscenen, Für Elise), the treble clef's long diagonal stroke (all of Für Elise first edition's sample); and **false hollow heads** on accidentals and clefs (Chopin, Villa-Lobos). Why the chains pass: each position alone fails the ring because the stroke runs on, but with its neighbours along the stroke discounted (and excusing the edge test's directions) the stroke's ink leaves the ring; my prediction that strokes would still fail held only for a pair, not for a chain. Not decided whether to keep it. An idea, untried: a waist between members (two touching heads meet in a neck narrower than their bodies; positions along a stroke don't), or members of a cluster must not line up along a stroke. **The waist, tried on examples** (2026-12-11, measured afterwards on the pairs the clusters added, not yet in `fast.ts`): along the segment between two members' centres, the ink's width across it (staff-line rows skipped); the waist is the narrowest width in the middle (0.3 to 0.7 of the way) over the narrower of the widest widths near the two centres; 0 when paper lies between them. On 64 random pairs (6 scores), judged by eye: about 22 real chords and 42 false. **The waist overlaps:** real chords from 0.31 to 1.10, false pairs from 0 to 1.0. But a rule of *touching (waist above 0) and a waist of at most 0.86* would have kept about 18 of the 22 real pairs and 7 of the 42 false ones: the pairs across paper (two stacked beams, accidentals) go, and so do most chains along strokes (thick bar lines, beams, straight stems, at 0.87 to 1.0). What it misses: Für Elise first edition's treble clef, whose curved stroke narrows between two positions (0.39 to 0.81), a beam or two (0.59, 0.75), a thick bar line (0.77); real chords lost at 0.87 to 1.10 (blobs merged so much they have no neck) and one pair across paper. The 0.86 is fitted to this same sample, so it needs checking on others. **On the whole test set** (2026-12-11): 206 pairs added by the clusters, 158 measured (22 at 0, 51 at 0.8 to 0.9) and shown sorted to the project owner to pick the threshold; 48 can't be measured (they lie along a staff line, so every sample at an end or in the middle falls on its rows, which are skipped). Of those 48, only about 3 add two real heads, a few add one real and one false, most add two false (the project owner: a false head hurts more than a missing one, so one real and one false is a worse outcome than neither). **Decided** (the project owner, 2026-12-11, after judging all 158 sorted): **the waist is not used.** Real and false pairs are spread all over its range and don't correlate with it.
    - **The whole test set compared with the last full run** (2026-12-10, before the symmetry cut; now with every change since: holes pooled once, the symmetry cut, the ledger mask fixed, the edge test, without clusters → with them): heads Bach 670 → 667 → 673, Für Elise first edition 906 → 893 → 937, Leipzig 1098 → 893 → 900, Bendel 3029 → 2943 → 2957, Chopin 2443 → 2424 → 2481, Clair de lune 1619 → 1619 → 1619, Consolations 4985 → 4837 → 4946, Mozart 326 → 326 → 326, Kinderscenen 4792 → 4765 → 4798, Villa-Lobos 680 → 669 → 725. Hollow heads: Bach 6 → 3 (the final chord's whole notes left), Für Elise first edition 82 → 78 → 86, Leipzig 212 → 7 → 11 (the slit now the default: no hole passes the symmetry cut but a clef's loop), Bendel 154 → 112 → 113, Chopin 116 → 104 → 115, Clair de lune 175 unchanged, Consolations 805 → 691 → 702, Mozart 3, Kinderscenen 712 → 706 → 717, Villa-Lobos 219 → 218 → 254. Slits: Bach, Leipzig and Chopin now the default (from 3, 4 and 3 holes measured before, false or duplicated ones among them); the others as before (Bendel 0.95 × 0.43, Clair de lune 0.90 × 0.40, Consolations 0.86 × 0.32, Kinderscenen 0.78 × 0.36, Villa-Lobos 0.79 × 0.43).
    - **Considered, not taken** (2026-12-10, the project owner): dropping the holes far from the others' shape and taking the median again only helps with many hollow heads and few false holes; with one half note and three "Ped." marks on a page it would drop the one real hole. A straightness test for the staff lines as for the ledgers: no problem seen yet.
    - **To do, in this order:**
      - **Kinderscenen's missed ledgers** (done): 11 real ledgers on the page cross a notehead and aren't detected (the project owner). Among them the E's above the bass staff: their second ledger crosses the head and sticks out only a little on either side (a first look misread them as the first ledger, clear below the head, which is rightly not detected). Why (2026-12-10, `LEDGER_FAILS` in `stafflines.ts`): all eleven are ledgers through a head that stick out only about 0.1 to 0.2 staff spaces on either side, so they run alone in only 2 to 9 columns (7 needed, 0.35 staff spaces), and those columns taper (run lengths from 1 or 2 px at the tips to 6 beside the head), so fewer still are of even thickness. Decided (2026-12-10, the project owner): nothing to change. All eleven heads are found anyway (the filled template, pass 1): stubs this short barely reach a template's outer ring, so the detection's threshold sits about where a ledger becomes too small to matter for the matching, which is what it is for.
      - **Ledgers that cross nothing** (the project owner, 2026-12-10): ledgers only serve the template matching, not reading the pitch, so one that touches no notehead and stays out of a template's outer ring doesn't matter. The one reason to start detecting them: if their ink counts in a real head's outer ring and rules it out. So if undetected noteheads turn up beside an isolated ledger, check whether the ledger reaches the template's outer ring.
      - **A staff really missing** (done, 2026-12-10): page 3's missed staff (the first system's bass) has no hollow heads, so it was simulated on page 5 by removing its third system's two staves; see "No hole filling" and "The horizontal band where no staff is known" above.
      - **Whole notes** (optional, the project owner, 2026-12-10): not considered so far; they would need a template of their own, much like the half note's, but in many scores a little bigger overall and sometimes rounder. Perhaps not worth it: the Bach's three hollow heads (its final chord) are whole notes, and the half note's template found all three.
      - **Better beam detection** (the project owner, 2026-12-11): beams it misses get false heads, alone or in the clusters' chains (the Bach's two stacked beams, many of Consolations'). An idea: detect parallel stacked beams together (two or three strokes of the same thickness and slope, a fixed gap apart), which may be easier than each one by itself.
      - **Thick bar lines, detected safely** (the project owner, 2026-12-11): a repeat's or a final bar line's thick stroke gets false heads in chains (Kinderscenen, Für Elise). Detecting them must not match a column of stacked noteheads (a chord's heads merged into one tall blob, as on the Chopin).
      - **Detecting accidentals** (the plan, the project owner, 2026-12-11): most false hollow heads are on sharps and naturals (Für Elise first edition, the Chopin, the Bach, Villa-Lobos), and the Chopin's many double sharps are small solid crosses. Detection serves as a veto: where an accidental is, no head may use its ink; which kind it is doesn't matter for that.
        - **A default per kind** (sharp, flat, natural, double sharp; double flat last), from Verovio's engraving fonts (Leipzig, Bravura, Petaluma, Leland, Gootville) drawn at 20 px per staff space, as a few parameters rather than an image: a sharp's two vertical strokes (spacing, length, thickness) and two slanted bars (slope, thickness, the gap between them); a natural's the same; a flat's stem (length) and bowl (width, height); a double sharp's size and arms. The matching zones (ink, paper in the gaps between strokes, an ignored band at the edges) are drawn from the parameters, as the head's from its ellipse.
        - **The score's own template, bootstrapped as the slit was:** the defaults matched loosely, only excellent clean matches kept (every limit met easily; isolated: nothing touching but staff lines; where accidentals belong: in a key signature, right after a system's clef on its staff positions, or just left of a notehead found, at its height, a flat with its bowl there), at least 3 that agree; their parameters' median becomes the score's template, else the default stays. The context rule guards against the drift Für Elise's slit had from false holes.
        - **The veto:** accidentals found before the heads, their ink marked so that no head's body may use it (as with the beams); only a clear match of the whole symbol rules a head out, so that one pressed against a chord doesn't erase a real head.
        - **To watch** (the project owner): a false sharp where two stems cross two staff lines (the spacing of the strokes and the bars' slope should tell them apart); a false flat on a half note whose head sits to the right of the stem's foot, which only happens in a stem-up chord with heads on the left too, while a flat stands alone on its side.
        - **Step 1 done** (2026-12-11; `accidentals-fonts.ts`, `accidentals-params.py`, `accidentals-defaults.json` in the experiment's folder): the five kinds drawn by Verovio in its five fonts at 20 px per staff space, measured, the median over the fonts the default. In staff spaces, vertical positions from the note's staff position (down positive): **sharp** 0.95 wide, 2.8 tall (top −1.40, bottom 1.35); its strokes 0.40 apart, 0.10 thick, the right one 0.15 higher; its bars 0.35 to 0.40 thick, centred at −0.54 and 0.47 (1.0 apart), rising 0.25 per staff space to the right. **Natural** 0.70 wide, 2.7 tall; strokes 0.57 apart, the left from −1.35 down to 0.70, the right from −0.75 down to 1.30; bars as the sharp's (0.35 thick, 0.94 apart, rising 0.25). **Flat** 0.85 wide; stem from −1.85 to 0.65; bowl 0.70 wide right of the stem, from −0.60 to 0.60, its hole about 0.95 tall. **Double sharp** 1.1 × 1.1, centred on the note, half of its box ink. **Double flat** 1.5 wide, stems 0.70 apart, like the flat vertically. The fonts' strokes are thin (1 to 3 px at this size); scans' are likely heavier, which the bootstrap is for. For the two traps: a sharp's strokes are 0.40 staff spaces apart, two stems of a chord about a head's width (1.2 to 1.5); a flat's bowl spans the note's position, right of a stem that rises 1.85 above it.
        - **Step 2, under way** (2026-12-11, stopped part-way; `accidentals-match.ts`, `accidentals-bootstrap.py`): the defaults now measured at 200 px per staff space and scaled down (at 20 px they differed by at most a few hundredths). The matcher draws each kind's template from its parameters; its ink zone is the glyph, its paper zone the paper at least 2.5 px from it; ink counted with the lines, paper with the line pixels as paper; loose matches at ink 0.75 and paper 0.2, then each match's surroundings and context (a head to its right at its height; a key signature, left of its staff's first head; "from the region's left edge" failed: on the Bach the region starts at the page's edge). On the Bach, the Chopin and Villa-Lobos, the clean matches with context (ink at least 0.92, paper at most 0.05, surroundings at most 0.15) looked all real and of the right kind in the samples (90 crops). **Für Elise first edition: no clean match at all;** its accidentals (9.5 px per staff space in the scan, faint strokes the threshold breaks, short, with steep bars) are far from every font, and its looser matches were false (a bar line and the bass clef's dot as a flat, stacked heads as naturals). The bootstrap ran (Bach 29 excellent matches, the Chopin 271, Villa-Lobos 108), but **its measurement is flawed:** the glyph is cut out within 3 px of the template drawn at the match, so the measured heights and tops are the template's, not the glyph's; and the naturals' bar slopes scatter widely. To do next: cut the glyph out by its own connected ink (lines as paper where they don't continue it), measure again, and compare each score's template with the default.
        - **Paused in the middle of a discussion** (2026-12-11; come back to it): step 2 was finished per score with each score's own template (the Bach: no false positive, no wrong kind, many misses; Für Elise first edition: one excellent match, so nothing looked for; the Chopin: good but a few false positives; Villa-Lobos: flats false on half notes and the brace), looking only for the kinds with at least 3 excellent matches (decided, the project owner). The project owner: misses are acceptable (each accidental found is a small improvement to the dots; a missed one changes nothing), false positives are not. Open: on the Chopin, a chord of thirds taken as a sharp (p. 2, top system; not a bug: its two heads a staff space apart fill the heavy, tilted bars at size 1.1, its stem and the fingering "3" above fill the strokes' ends; ink 0.92, paper 0.08, at the limits; a notehead to its right exists, the next chord, so that rule wouldn't help; a paper limit of 0.05 would lose about 70 real ones), and flags taken as flats on its last page (paper 0.078 and 0.079, not yet looked at). Proposed, not decided: paper checked per part (the hole between the bars, the gaps between the strokes' ends; each at least about 90% paper), and no sharp whose bars are two filled heads found. The context rule of a notehead to the right needs care with key signatures, also changes in the middle of a system (the project owner).
        - **Steps:** 1. the defaults from the fonts; 2. the matching on the scores with the problem (Für Elise first edition, the Bach, the Chopin, Villa-Lobos), the excellent matches and each score's template shown; 3. the veto, and what it does to the known false hollow heads and to real ones.
      - **Stems to rule out false heads** (the project owner's idea, 2026-12-11; experiment `stems.py`, not yet used by the matching): a filled head must have a stem, normally up on its right or down on its left; a hollow head has none, one on the normal side, or one on the odd side with other heads on it. Very generous about what counts as a stem (faint, broken), since only false positives may be ruled out. First version (dark halfway to the ink threshold, gaps up to 0.25 staff spaces) ruled out hundreds of real heads (Kinderscenen's faint stems, Bendel's broken ones); the second (dark at 0.2 of the way, gaps up to 0.5, at least 2 staff spaces long) rules out, filled / hollow: Bach 0/0, Für Elise first edition 0/8, Leipzig 8/2, Bendel 37/13, Chopin 0/4, Clair de lune 2/3, Consolations 34/45, Mozart 0/0, Kinderscenen 17/12, Villa-Lobos 9/11. Looked at: filled, Für Elise Leipzig (all the clef's tail), Villa-Lobos (8 of 9 false) and Clair de lune (1 of 2) are good; Bendel, Consolations and Kinderscenen still rule out many real heads (faint, broken or short stems, stems beside the searched columns) besides false ones (parts of beams, empty spots at the region's top edge, metronome marks). Hollow: accidentals and rests well ruled out, but real heads too: seconds in a chord (the other head beside the stem, not along it: Clair de lune, Chopin, Kinderscenen) and whole notes on ledger lines (Consolations, Chopin). Fixed after (Clair de lune lost real heads of both kinds): a stem that leaves the region still dark counts (the region had cut one at exactly 2 staff spaces); a chord's other heads are looked for along the stem up to 8 staff spaces (the walk stopped at 3); the other head of a second counts (on the stem's other side, 0.25 to 0.75 staff spaces behind; a head level with it doesn't, or every accidental beside a head would be saved). Counts since, filled / hollow: Bach 0/0, Für Elise first edition 0/8, Leipzig 8/2, Bendel 36/9, Chopin 0/2, Clair de lune 0/0, Consolations 24/42, Mozart 0/0, Kinderscenen 8/6, Villa-Lobos 2/8. (The first sheets placed the circle wrongly near a region's edge, so the "empty spots at the top edge" were heads elsewhere.) Still lost: Kinderscenen's half notes beside a quarter note of another voice at the same pitch, sharing the stem between them (level, like an accidental beside a head). Then tried only on heads whose match score was below the median of their score's heads of that kind (one absolute limit can't fit every score): it saved 27 real heads but also 4 false ones (accidentals), and still ruled out many real heads (Bendel's and Consolations' filled heads without a visible stem in the scan, Kinderscenen's shared stems). **Not good enough** (the project owner, 2026-12-11): the stem test isn't used.
      - **Beam detection, BEAMS3** (2026-12-11 and 12, the project owner's ideas; `fast.ts`, `BEAMS3=1`, `B3_GROUPS=1`; the old tracking stays the default). First, beams at least twice the staff lines' thickness (`LINE_THICK`, passed by `run-score.py`): the 0.2 staff spaces before was a staff line's thickness on the Bach, whose lines passed as beams. Then, in order:
        - **Idea 1, independent edges:** each column's run gives a point for the top edge and one for the bottom, each judged against its own edge's line (fitted to the last 2 staff spaces of good points), so a stem, a head or a line merging with the beam spoils one edge only. A chain ends when either edge misses for more than a staff space. Judged by **rolling windows** (1 staff space, at least half good on each edge; a global share let two heads joined by a slur pass), and **cut in pieces** instead of rejected: a column is kept when some passing window covers it, and every run of misses longer than half a window is cut out exactly (cutting whole failing windows ate half a staff space of good beam on each side). A piece needs 2 staff spaces, straight (rms 0.1 staff spaces), parallel edges, at most 35°, between twice a line and 5 staff spaces thick (5 thick beams in a poor scan).
        - **The start:** the first columns set the expectation, so a beam that starts at a stem (or a merged neighbour) was found late. Now: chains start from runs up to 5 staff spaces; a chain takes a run only when one of its edges matches; chains share runs; each chain is followed **backwards** from its start against its fitted lines; then **consensus**: every column judged again against lines fitted locally (2 staff spaces on each side), so a wrong first point (a stem's cut-off corner) is outvoted. The extent is wherever the windows pass; one edge may miss at a few columns (a stem).
        - **Idea 2, groups:** a column also offers runs of at least twice a line joined across gaps of at most 2.5 line thicknesses (`B3_GAPMAX`), followed like runs. The paper inside a piece (more than a pixel inside its edges; notches connected to the top or bottom edge, down to a quarter of the thickness, left out) must lie within 2 px of the gap lines of n = 2 to 6 evenly spaced beams (90%), or be under 2% of the band (a block with every gap closed: no head is made of it).
        - **A short piece** (under 3 staff spaces) needs both edges at least 80% good, or one edge clean (rms at most 0.03 staff spaces): two heads touching in a second (Bendel, the Bach) passed everything else; their edges are curved on both sides.
        - **Results (2026-12-12):** the Bach's beams nearly all found (sheets in the session); heads with the new beams against the old: the Bach unchanged; Consolations 69 false heads on beams gone, 2 new false; Bendel 23 gone, 4 new; Chopin 3 gone; no real head lost (all looked at). **Open:** Bendel p. 8, a single beam whose band holds 5% paper not on gap lines (probably deep corners at its ends): lost, 4 false heads on it; Consolations p. 5, a beam end whose edges fit with different slopes (0.34 against 0.22): 2 false heads; on the Bach, a few steep pairs still partly missed. Next: the other scores, the time (about 14 s on the Bach's page, the old tracking still running too).
      - **Clusters again** (the project owner, 2026-12-11; turned off in `run-score.py` since, `RS_CLUSTERS=1` turns them on): once beam detection is better, thick vertical lines are detected safely, and accidentals, clefs and perhaps rests are detected (the optional task for templates of the symbols that cause false positives), try the clusters of touching heads again: most of their false heads were on exactly those.
      - **A new default slit:** once everything else is settled, measure the slit on the whole test set (and perhaps synthetic data on top of it) and take the default from that (the three real measurements so far suggest about 0.9 × 0.38 of the head's semi-axes, against 0.8 × 0.3 now).
    - **A rule to look at first if clean heads are ever hard to find on a score:** a seed's core may be at most 0.8 staff spaces tall (and 1.2 wide); the project owner finds it odd.
    - **The drafts** (`packages/imaging/scripts/notehead-experiment/`, throwaway, with a README): `stafflines.ts` (staff lines, `LEDGERS` for ledger lines), `templates.ts` (both templates; `HBAND` the horizontal band, `MASK` the masked sweep, `ONE`/`SLITONE` the single-template trials, `PROBE` the diagnosis, a 7th argument for the debugging pictures). To be rewritten for `packages/imaging` when built.
    - **Not yet run:** the Consolations experiment itself (pitches and durations with and without dots); the template matching now makes it possible.
    - **The image's size at the provider:** the stretch crops (1063 and 1526 px wide) are under Claude's 1568 px limit, so the dots reach the model as drawn; on system crops (2576 px, scaled to about 60%) a dot's size must be set from the size the model receives.
    - **Next:** how the aids combine (dots with the ruler, which fixed system 7), the drawing style, and more stretches and scores.
  - **Limits:** two stretches, three runs each, a clean scan, hand-measured lines, a minimal prompt. Next would be more stretches and scores, `extract`'s own prompt, and guides drawn from `layout`'s staves.
- **The overlay's colour** (decided 2026-12-06, the project owner, if the guides are an overlay): a config parameter of each stage that draws them, like `layout`'s "Overlay color", with the same presets. When the stages after `layout` are planned, it defaults to `layout`'s colour, but it stays a parameter of its own: `layout`'s choice may have been a poor one that the user fixed by hand in `fix_layout` rather than pay for `layout` again.
  - **The ruler and the tint together:** they don't exclude each other, and each covers the other's weak spot.
- **The experiment then compares four versions of the same crops** (none, the tint, the ruler, both), on systems where the model misread pitches, notes with ledger lines in particular. It counts the readings that become wrong as well as those that become right, in case the guides confuse the model where it was right before.

### Notehead detection on Kinderscenen
`#experiment`

Look at the notehead detection (the task "Pitch guides": two templates measured on the whole page, turned per staff, passes with the heads found masked; `packages/imaging/scripts/notehead-experiment/`) on Kinderscenen (first edition, `testset/schumann_kinderscenen_first_edition.orig.pdf`) as closely as was done on Consolations: understand where the remaining mistakes come from and how the method could be improved. Known so far (p. 3, system 2; a low-resolution scan, 9.5 px per staff space): pass 2's heads were all false, on beams; the half note of measure 3 is missed; the page has only one clean hollow head, so the slit stays a rectangle.

**First look** (2026-12-08, Claude; `PROBE` in `fast.ts` places both templates by hand and reports every measure):
- **False heads on beams, and why pass 2 adds more.** Pass 1 already puts heads on beams, at their ends: the beams here are thick wedges with rounded ends, and an end passes the filled template (inside 91% fat ink, ring 15%). A beam's middle fails in pass 1 (ring 33%, the beam continuing on both sides), but once the false heads at its ends are masked, its ring drops under 25% and pass 2 accepts it: **pass 2 amplifies pass 1's false heads**, along the beam. Fixing pass 1's beams would fix pass 2's. An idea, not tried: reject a fit whose fat component (the connected fat ink it sits in) is long and thin, like a beam (much longer than a head, thinner than one), which heads, even touching in a chord, aren't. Scaled up 2× (19 px per staff space) pass 1 put 7 fewer heads on beams, but not none, and pass 2 still found 8 on beams.
- **The half note of measure 3:** at 9.5 px per staff space its hole is two slivers a pixel or two wide, either side of the staff line through it; after line removal the line inside the hole remains (the slivers are barely paper, so the run through the line is long). The slit template (still the rectangle) fails narrowly (body 78%, min 80); the filled template far off (inside 46%). On the whole page only one hole was measured. Closing the ink by 1 px before looking for holes (`CLOSE=1` in `fast.ts`) found none; scaling 2× didn't help either. At this resolution a half note's hole hardly exists in the binary image; a lower body limit, or a slit default better matched to old prints, would be the levers.

**Beams and vertical strokes found first** (2026-12-08, the project owner's idea; `STROKES` in `fast.ts`): beams (never vertical: chains of vertical runs of ink across neighbouring columns, at least 2 staff spaces long, straight within 0.1 staff spaces, no steeper than 35°, thinner than the page's head (median run under 0.9 of its height) and evenly thick (the middle 80% of runs within 0.25 staff spaces; a head's runs grow and shrink across it)), and vertical strokes (vertical runs at least a staff's height long, 4 staff spaces, and of them only the pixels whose horizontal run is at most 0.6 staff spaces: bar lines and long stems; the project owner: at 3 staff spaces, and even at a staff's height on its own, a column through a chord's touching heads (d-f-a, or four notes) could count as a stroke and reject the chord's heads; a head is about 1.5 staff spaces wide, so the thinness across keeps chords out; on the five systems tried, no change from the 3-staff-space version). A template's inside (filled) or body (slit) may hold at most 30% of their ink.
- **Kinderscenen:** of the 25 false heads on beams (16 in pass 1, 9 in later passes), all but 2 are gone (65 heads instead of 90, no real head lost); scaled 2×, 18 fewer false heads, the same picture. The beams here are thick (0.74 staff spaces, the head 0.88 tall) and short (about 2.3 staff spaces): a fixed limit of 0.6 staff spaces missed them all; relative to the measured head, with the evenness test, they're found.
- **Für Elise, Clair de lune, Consolations:** no change (their false heads are a rest and a flag, not beams; Clair and Consolations had none).
- **Stroke ink must still count in the outer ring.** A first version discounted it there, as masked heads are: on Für Elise, the lower of a double beam wasn't detected while the upper was, the upper no longer counted in the lower's ring, and the lower beam passed as a row of heads (11 false heads). Discounting in the ring is only safe for ink certainly identified; rejecting templates on stroke ink is safe regardless.
- **Kinderscenen's stems** nearly vanish in the binary image (faint grey strokes in this scan), so its vertical strokes are mostly bar lines.

**Vertical strokes taken out again** (2026-12-09, the project owner): they were meant to keep heads out of thick bar lines (a repeat's), but stems bothered no one and the rule risks ruling out real heads; kept in the code for later (`VSTROKES`), off. Only the beams stay in the algorithm.

**The half note of measure 3, with an elliptical slit** (2026-12-09): the slit set by hand (`HOLE_FORCE`: semi-axes 0.75 and 0.4 of the head's, tilt 40° to the staff, the head's 39°; the hole's two slivers lie inside it) finds it (body 90% ink); so do 0.7 × 0.35 at 40°, 0.7 × 0.3 at 50°, and the new default (0.8 × 0.3, the head's tilt), which now replaces the rectangle when too few holes are measured.

**The edge test** (2026-12-09, `EDGE` in `fast.ts`; see the task "Pitch guides"): it removed the last 4 false heads on beams (two beams of measure 4, found in pass 1 and 2), no real head lost: Kinderscenen now has none on beams.

### Notehead detection on Für Elise
`#experiment`

The same for Für Elise (Leipzig edition, `testset/beethoven_fuer_elise_leipzig.orig.pdf`). Known so far (p. 2, system 3; a scan at 37.8 px per staff space): one sixteenth rest still matches the filled template; the slit is measured from false holes, too round and off centre.

**First look** (2026-12-08, Claude; `PROBE` and `HOLES_LIST` in `fast.ts`):
- **No head is missed on the system.** The two high notes thought missed are found (the E in measure 3 at (2225, 31), the E above the bass staff in measure 2 at (1324, 516)); Claude misread the overlay.
- **The "head lost at half size" was a false head at full size,** on the flag of the first eighth of measure 4 (inside 95% fat ink, ring 20%); at half size the flag doesn't match, and the real head above it is found at both sizes. So half size is better here, not worse.
- **False heads:** at full size, the sixteenth rest in measure 2 (its hook a round blob: inside 94%, ring 23%) and that flag; at half size only the rest. The model can judge both.
- **The false holes** (35 measured on the page): holes in sharps, in the pedal marks' stars, and in flags, each counted about twice. On the page, after hole filling, a sharp's small holes are filled and its body becomes a solid blob that the filled template accepts; the hole measurement then trusts that fit and measures the sharp's hole. Deduplicating by the hole's centroid isn't enough (two fits on one blob see different parts of the hole). Needed: a check that a hole belongs to a hollow head: one enclosed component, deduplicated as a component, near the head's centre (within about 0.15 staff spaces), elongated roughly along the head, its area a plausible share of the head's.

**The edge test** (2026-12-09): at its default (12 of 16 directions) it leaves the rest and the flag; at 13 the rest goes, at 14 both (40 heads, no real head lost here). But on Consolations already 12 removes a real head (one of a chord's two heads a second apart, side by side), so a stricter limit costs chords.

### Fix the notehead templates by hand
`#optional` `#idea`

The project owner (2026-12-09), for the notehead detection (the task "Pitch guides"): let people fix the templates when the measurement was poor. For each kind (filled, hollow), the user scrolls through the score to a note of that kind, a simplified template is laid over it (e.g. the outer ring and the horizontal band in the slit), and they zoom in until it sits on the notehead; then sliders for the angle, the eccentricity and the rest until the template fits the head exactly. That would also save scores whose templates were measured badly.

### Templates for what is mistaken for noteheads
`#optional` `#idea`

The project owner (2026-12-09), for the notehead detection (the task "Pitch guides"): templates for the symbols that cause false positives (sharps, flats, naturals, rests, clefs), matched first and used to rule out heads found on them. The templates would come from a small collection drawn from several typesettings (e.g. Verovio with different fonts and settings), scaled by the staff space. For another release.

- **The false positives that prompted it** (2026-12-09, at staff spaces of 16 to 28 px): a sixteenth rest's lower blob (Für Elise), a key signature's sharp whose crossing the print thickened into a blob (Consolations, at 28 px only), and the lower curl of a treble clef in a clef change (Für Elise, the first of its three heads). The edge test, during the matching or after it, doesn't remove them without removing real heads as well. Those that only worry little (the owner: the model has to tell them apart by context, as a person does): the ball of a treble clef's tail, and the bowls of "p" and "o" in dynamics and text.
- **As a veto, not a search** (Claude's assessment): a window around each candidate head is matched against the symbols ("is this blob part of a sharp, a rest, a clef?"), a few dozen windows per system instead of every position, so it costs little next to the head matching; a search of every position with ten symbols in two or three fonts would cost 10 to 30 times the head matching, seconds per system.
- **Risks:** fonts. Verovio's are modern, and old plates (worn, or 19th-century shapes) often won't match; a missed veto only leaves things as they are now. A wrong veto loses a real head, which is worse: a flat's bowl looks like a hollow head with a stem, and an accidental stands right against a chord. So a veto needs a clear match of the whole symbol, not only of the part over the head.
- **Possibly better:** learn the symbols from the page itself, like the head template: start from the typeset shapes, keep only confident matches, measure the engraver's own shapes from them, and match again.

### Typesetting parameters measured from the original
`#optional` `#idea`

The project owner (2026-12-10): measure from the original, automatically, the typesetting parameters for Verovio that would make the engraving look as much like it as possible, so the user can engrave with them or with our defaults (which should look very good on their own once tuned). Without an LLM where possible, or as an optional feature, so that nobody has to pay for it.

- **What could be measured, and from what:** the staff space and the staff lines' thickness (the staves, `layout`; the line removal measures the thickness); the page size and margins (the system boxes against the page); the systems per page and measures per system (`layout`'s boxes and bar lines, `extract`'s measures); the noteheads' shape (the notehead templates of the task "Pitch guides": size, proportions, tilt, the hole's shape), matched to the nearest of Verovio's music fonts (Leipzig, Bravura, Petaluma, …) or to its options for them; stem and beam thickness; the text font (the hardest; perhaps only serif or sans and a size, or the closest of a few).
- **Where:** a computed stage of its own, or part of `engrave` (an option "like the original"), or a step that only measures and writes them; decided when it is built. Its output an artifact of its own (Verovio's options as JSON), perhaps in the downloads, or added to the run report.
- **Typesetting stays apart from the music** (the app is about the music): the parameters never go into the MEI, which keeps engraving with Verovio's own breaks (`docs/stages/engrave.md`, "No "as in the original" breaks"). "Measures per system" means density, not the original's breaks (the project owner): Verovio's spacing options (`spacingLinear`, `spacingNonLinear`), its scale, the page's size and margins decide how much fits on a system before it breaks; matching the original's density through them would bring its systems close to the original's without encoding any break.

### Sort the statistics' project lists by name
`#optional`

In every list of projects on the Statistics page (Costs: the average per page's list, and the detailed overview's Project section, `docs/statistics.md`, "The costs view"; Usage: the project picker of the active hours): sort by name as well as by date. Everywhere or nowhere (decided).

### Search the statistics' project lists
`#optional`

In every list of projects on the Statistics page (as above): a search field that keeps the projects whose name contains the text, ignoring case, as the project picker in the header does. Everywhere or nowhere (decided).

### Keep a run going while another page of the app is open
`#optional`

Not for the first release (decided 2026-11-03): the navigation it protects (Settings, Statistics, About, another project) is rare during a run, and a run is fragile anyway (a phone stops it when the app goes to the background). Until then, leaving a project while it runs asks first (`docs/project-view.md`, "Leaving a running project").

Today a run belongs to the project view: opening a menu page (Statistics, Settings, About) or another project unmounts it, after the question, and its cleanup aborts the run (`usePipelineRun.ts`, the project view's run controller). The outputs saved stay; an LLM answer on its way is lost, although it is paid for; the stage is released at once and shows as interrupted, and a retry asks only for what is missing (docs/database.md, "An interrupted run"). The same in the web app and in cadenza. Switching to another window doesn't stop a run (a hidden window's timers are slowed, but the heartbeat stays within the 3 minutes).

To do: move the runner (`usePipelineRun`: the abort controller, the Auto loop and the wake lock; the heartbeat is `runPlan`'s) out of the project view to the app's top level, so a run goes on whatever the app shows, and the project view only shows it. Then: where the user sees a run going on while elsewhere (e.g. in the header or the project picker), and what a second project's Run does while one runs (one run at a time, as the calls are sequential, §10).

### Check Access's token in the Worker
`#optional` `#security`

Cloudflare Access checks every request before the Worker runs, for a Worker protected as a whole (worker-level or account-level Access, which covers all its addresses). Cloudflare's older guide for workers.dev still advises validating the JWT that Access adds (`Cf-Access-Jwt-Assertion`) in the Worker as well, against the team domain's keys and the application's audience: a second lock, should a setting ever leave an address open. `ctx.access` would make it a one-liner, but it isn't passed to Workers with static assets, which ours is, so it would be the header and `jose` (or WebCrypto), with the team domain and audience as settings (in `NOT_SECRETS`, §10). Not for local development or cadenza, which have no Access. Decide whether it is worth it.

### Build the test environments
§12: the start script, the build script and a first environment.

The plan (decided), moved from `docs/overview.md` §12:

For trying the app by hand on prepared data, locally only (no remote test database or bucket).

- **A test environment is a folder** in the repo, `testenvs/<name>/`, with:
  - the local D1 and R2 state, which `wrangler dev` reads from any folder (`--persist-to`);
  - a secrets file, loaded with `--env-file` instead of `.dev.vars`. It holds fake or test-only keys, and real keys are never committed.
- **Environments are built by a script, not by hand:** it applies the migrations to an empty folder (`wrangler d1 migrations apply --local -c wrangler.local-dev.jsonc --persist-to`), then adds PDFs and projects through the API. Wrangler's local storage format is internal and can change between versions; with the script, an environment can be rebuilt after a migration or a Wrangler update.
- **One command starts an environment,** e.g. `npm run dev:env -- <name>`:
  1. refuses to start if the test ports are taken;
  2. copies the environment to a scratch folder, so the prepared one stays as it was;
  3. starts `wrangler dev` on the copy and Vite, on the **test ports** (e.g. 8887 and 5273), apart from the normal ones (8787 and 5173). There is one pair for all environments: only one runs at a time. Vite's proxy target, now fixed to `localhost:8787` in `apps/web/vite.config.ts`, comes from an environment variable. Vite listens on `127.0.0.1`, since WSL2 may not forward a server that only listens on IPv6;
  4. waits until the app answers, then opens it in a browser with a **throwaway profile**;
  5. when that browser is closed, stops the servers and deletes the copy and the profile.

  Deleting on exit will fail now and then (a crash, a killed terminal, a file still locked on Windows). So the copy and the profile get folder names with a short random part (e.g. `score3ly-test-3f9a1c`): a leftover from an earlier run never gets in the way of the next one.
- **Throwaway profiles, not private windows:** a fresh profile starts with empty storage (OPFS, `localStorage`, history), so environments never mix, and it behaves like a normal browser. Private windows keep storage in memory with a much smaller limit, which the image cache (§2) can exceed, and they join the running browser instead of starting a separate one.
- **Firefox and Chrome** are supported, from Linux and from WSL2 (the browser then runs on Windows and reaches the servers in WSL through `localhost`):
  - **Firefox:** `firefox -no-remote -profile <folder> <url>`. `-no-remote` starts a separate Firefox even while a normal one is open. A `user.js` in the profile turns off the welcome pages, the default-browser question and telemetry prompts.
  - **Chrome:** `chrome --user-data-dir=<folder> --no-first-run --no-default-browser-check <url>`. A separate user data folder is a separate browser.
  - **From WSL2,** the browser is the Windows program (e.g. `/mnt/c/Program Files/Mozilla Firefox/firefox.exe`), and the profile folder is on the Windows side, in `%TEMP%`: browsers keep their storage in SQLite files, which don't work well on the network file system through which Windows reaches WSL. The script finds `%TEMP%` with `cmd.exe /c echo %TEMP%` and converts paths with `wslpath`.
  - **Which browser and where it is installed** is a local setting, in an uncommitted file, with the usual install paths as defaults.

To check when building it: whether an existing `.dev.vars` makes Wrangler ignore the `--env-file`.

### An Android app
`#optional`

The one way to let a phone run a pipeline in the background (discussed 2026-11-03): on a phone, a web app stops when it goes to the background, and nothing can prevent it; on iOS a packaged app is suspended as well, so this is for Android only. After the first release.
- **A wrapper, not an app written from scratch:** Capacitor (Ionic's; Electron's idea for phones) puts the web app in Android's own browser view (Chromium) and makes the Android project around it, built with Gradle and the Android SDK.
- **The native part:** a foreground service, as music players use, started when a run starts and stopped when it ends, with a notification ("score3ly: Extract, system 12 of 40"). A community Capacitor plugin, or about a hundred lines of Kotlin. Android 15 limits some kinds of these services to about 6 hours a day: plenty.
- **The risk, to settle first with a prototype on a real phone (about a day):** the service keeps the process alive, but the browser view may still pause its JavaScript timers in the background, which would stop the heartbeat (`docs/database.md`); Capacitor's settings or a line of native code should prevent it.
- **A client of the user's own deployment:** a phone can't run the Worker (no Node, unlike cadenza), so the app asks for the app's address on its first start and logs in through Cloudflare Access inside it. Nothing in the APK is the user's, so one APK serves everyone.
- **Distribution:** without a store, for free (users already deploy to Cloudflare or build cadenza themselves): an APK signed with our own key (free), on GitHub's releases, or built by users themselves like cadenza; installed by allowing installs from unknown sources. One key, so a new version installs over the old one.

### Closing cadenza during a run
`#bug` `#next-release` `#manual-test` `#owner`

`docs/desktop.md`, "Closing during a run": closing the desktop app while a stage ran probably did nothing at all (Electron cancels the close silently when the page holds back from being unloaded). Fixed 2026-11-03 without trying it: the main process asks with its own dialog (`will-prevent-unload`, `apps/desktop/src/leaving.ts`), as Electron's documentation describes; Electron can't run in the sessions' environment. To check by hand in cadenza, during a run (the fake model with many pages, so it runs long enough):
- Close the window: "Are you sure?", "Closing will interrupt …". Cancel: the window stays, the run goes on. Close: the window closes (and the app quits, but on macOS).
- Reload (Ctrl+R or Cmd+R): "Are you sure?", "Reloading will interrupt …", the same two ways.
- The same during an import, and with an edit that failed to save.
- Quit from the menu, and Cmd+Q on macOS: the same question as closing.
- Without a run, closing and reloading ask nothing.

### A run in a background tab
`#manual-test` `#owner` `#next-release`

On a computer, a run should go on while its tab is in the background: the page keeps running, and the heartbeat (once a minute, stale after 3) stays within its limit even under Chrome's strongest timer slowing (once a minute after 5 hidden minutes). What isn't known: whether Chrome's Memory Saver, Edge's sleeping tabs or Safari put a busy tab to sleep after a while, which would stop the run. Run a long pipeline (a real model, or the fake one with many pages), then spend 30 minutes or more in another tab and another window, in Chrome, Edge, Firefox and Safari; note what each did. The user guide's text depends on it ("Help").

### Google Drive
§3, §10: picking source PDFs with the Picker, and exporting to an app-created folder.

### Model configs per kind of work
`#optional`

`docs/llm.md`, "Which config a stage uses": a level between a stage's own config and the default, in the advanced settings: a model config per kind of work, used by every stage of that kind that has no config of its own. Proposed kinds: finding layout boxes (`layout`), analyzing the pages (`analyze`: metadata and observations), extracting the music notation (`extract`, `apply_review`), reviewing (`review`).

### OpenRouter's prices in the config form
`#optional`

`docs/llm.md`, "Configs" (priced by the provider): the settings card shows the range of an OpenRouter model's four prices among the providers that run it, with the fee included (`/api/model-configs/<id>/price-range`). The create and clone forms could show the same for the model picked, listed or unlisted (once its identifier is typed), at the form's region and with the fee of the account picked: the Worker's lookup taking a model string and a region instead of a config's id (`fetchPriceRange` in `apps/worker/src/llm/prices.ts` already does), and the form asking again when the model, the region or the account changes (debounced while the identifier is typed). An unlisted identifier OpenRouter doesn't know could be said there too ("OpenRouter has no model …"), before the config is saved.

### Open-weight models through OpenRouter, GLM first
`#experiment`

The project owner (2026-12-08): support open-weight models through OpenRouter, GLM above all. Not supported yet: the app's model families are Claude and Gemini only (`docs/llm.md`, "Providers and families"; `apps/worker/src/llm/adapters.ts`), and OpenRouter's adapter (`openrouter.ts`) serves only those. The work: GLM as a family (and perhaps others: DeepSeek, Kimi, Qwen), its pair with OpenRouter, its effort levels, its image limits, and the model list's entries (`model-list/`, `gather/openrouter.ts`); then a run to see whether its vision and its structured output are good enough for the stages (`docs/llm.md`: open-weight models differ by who serves them, in quantization, context limits and JSON support, and OpenRouter doesn't pin who does; `require_parameters` already keeps out providers without structured output).

### T-Systems as a provider
`#experiment`

The project owner (2026-12-08): T-Systems (Deutsche Telekom) as a provider, a European platform for models served in Germany. To find out first: which models it serves (with vision and structured output), its API (OpenAI-compatible or not), its keys, prices and data terms; then a provider in `apps/worker/src/llm/` and the model list, as for OpenRouter (`docs/llm.md`, "Calling the providers").

### Try a run on a real phone that goes to another app
`#manual-test`

§5.8: while this device runs a stage, the screen is kept on (the Screen Wake Lock, `apps/web/src/wakeLock.ts`, asked for again whenever the app comes back to the front; built, tried in Chromium with the API stubbed; on the project owner's Android phone, the deployed app kept the screen on through a 20-minute `extract`, 2026-11-10). Left: the browser drops the lock when the app isn't in front, so the page can still be suspended; check that the run carries on where it stopped when the app comes back, and what other devices show meanwhile (it turns "Interrupted" after three minutes without a heartbeat).

### The Worker finishes an LLM call on its own
`#optional`

§5.8: an answer that was paid for is lost when the tab is closed or a phone suspends the page mid-call (accepted). Some day, perhaps: the Worker finishes the call and stores the answer on its own, so resuming finds it. Only for calls nobody chose to stop (a closed tab, a suspended phone); Stop cancels instead (see "Stop cancels the LLM call").
- **The project owner wants a plain Worker** (2026-11-09): no Durable Objects or Workflows. On Cloudflare, a Worker whose client has gone has at most about 30 seconds of `waitUntil` left, and calls often take minutes (a `layout` page with Gemini: several minutes), so a plain Worker can't do it; the desktop app (Node) could. Not sure whether it is worth anything then.
- **If it is done:** a request identical to one still running (stopped, then Run again unchanged) must wait for that call instead of paying for it twice; and the spending cap can be overshot by the call finishing in the background, whose cost lands late. The Worker serves requests side by side, so a call finishing in the background doesn't hold up the next one (only the browser sends one call at a time).

### Remove the override of `minimatch`
`#security`

The root `package.json` overrides `minimatch` versions 7.0.0 to 11.0.0 with `^11.0.8` (2026-11-12), against a moderate advisory (GHSA-g3hv-75wg-m249, a denial of service by globs) that `npm audit` reported 6 times, through `@electron/universal`, `app-builder-lib`, `dmg-builder` and `electron-builder`. Only used when packaging the desktop app, never at run time. No electron-builder release had fixed it then (26.18.1 and 27.0.0-alpha.14 still want `minimatch` `^10.2.5`), and `npm audit fix --force` would have downgraded electron-builder to 24.13.3. The override touches only the copies electron-builder uses (10.2.6, and 9.0.9 under `@electron/universal`), not the 3.x and 5.x copies of other packages, whose API version 11 doesn't have; the parts of the API they use (`Minimatch`, `minimatch`, `.set`, `.negate`, `.match`) are unchanged, and a Linux `dir` package built with it was byte for byte the same as one without.

To do: once an electron-builder release depends on a fixed `minimatch` (11.0.1 or later), update to it, remove the override from the root `package.json` (and the stale entries from `package-lock.json` with `npm install`), and check that `npm audit` stays clean.

### A run mode between Auto and Manual
`#optional`

§5.1: run automatically, but stop when a model asks for human input.

### A "needs you" state for stages
`#optional`

`docs/project-view.md`, "The pipeline panel": for a model asking for human input; left out for now, easy to add.

### Split the whole-score analysis of long scores
`#optional`

§6, `analyze`: chunks of about 20 pages with some overlap, each call knowing it sees a part and where the overlap is, instead of stopping at the size limit. Still valuable for what the call looks for (repeats, endings, recurring melodies).

### Choose places by tapping the score
`#optional`

In `fix_observations`: a bar line or a stretch tapped on the page, instead of the pickers.

### Links between observations made by the model
`#optional`

Only if needed: if real scores show code linking repeats, endings or spanning marks wrongly, the whole-score call could say which items belong together, by their ids.

### More about the transcription in the MEI
`#optional`

Confidence, what was confirmed, the models used, through existing elements of the schema or as a report appended to the file (`docs/stages/analyze.md`, "The metadata", "No `@cert`").

### Undo and redo could bring the change into view
`#optional` `#nice-to-have`

As in a code editor, undoing or redoing a change on a part of the page that is zoomed out of view would pan (and zoom) to it.

### Go straight to the flagged pages in `fix_layout`
`#optional`

Later, perhaps never: an arrow to the next flagged page, or the flagged pages marked by the page counter.

### Stages that would run as no-ops stay finished
`#optional`

After a change in the middle, a later stage whose inputs and config come out the same, so that it would be served entirely from what is stored, isn't shown as needing to run again (e.g. `fix_observations` after a new `fix_metadata`).

### Keep `fix_mei`'s edits through a re-run
`#optional`

`docs/stages/engrave.md`: rough patching, not git. The unit is a measure, by its `xml:id`: after a new extraction, a measure still identical to what `fix_mei` started from gets its final text; the rest is dropped and reported. The parts outside the measures (the header, the `scoreDef`) need units of their own.

### Going back to an earlier applied version in `fix_mei`
`#optional`

Every applied version would have to be kept, and listed.

### Running the pipeline on the server
`#optional`

Optional but desirable; big, and tricky to get right. Today the browser drives the pipeline and does all the PDF and image work, so a run only advances while the app is open and, on a phone, on screen.
- **Preferred: all-in.** The whole pipeline runs on the server, PDF and image work included. The browser only shows results and takes the user's input, and a run doesn't depend on any device.
- **Whether that is possible is the thing to think about first.** A Cloudflare Worker has little memory and, on the free plan, almost no CPU time, and it has no canvas to render vector PDFs with. Image work may need the paid plan ($5/month), or a container, or may not fit Cloudflare at all.
- **In its favour:** the image operations are our own TS/WASM code (§8.2), not the browser's, so they can run elsewhere. With one place doing the image work, the effort to get identical pixels on every device (§8) would mostly fall away.
- **Against it:** derived images would live in R2 and not on the device, 150–300 MB per PDF (§2), which eats the free 10 GB quickly; and "no server-side compute" (§2) is one of the reasons the app is free to host.
- **Fallback: a split.** The browser keeps the PDF and image work (the short part at the start) and uploads the crops to R2; the server runs the remaining stages on its own (the LLM calls, the light checks and the assembly between them) with Cloudflare's building blocks for long-running, resumable work (Workflows, Durable Objects). Waiting for an LLM doesn't count against a Worker's CPU limit, so this may fit the free plan. To be checked against the current terms.
- Either way, first find out how long a real extraction takes. Until then: keeping the device awake and reliable resuming.
- On the desktop version (§3) it is simple: no Worker limits on CPU time, no free-tier quotas.

### Entering the LLM keys in the app
`#optional` `#security`

The keys are stored in D1, encrypted with one master key, which is the only secret left to set on the host. The Worker decrypts a key only to call the provider and never sends it back to the browser: the settings page shows "set", and perhaps the last four characters. Whoever gets past the login can replace a key, but not read one.
- **Why:** it decouples the app further from Cloudflare. A SQLite database, object storage, a server and one secret can be had from other providers, and with the right ports and adapters (§3) the app becomes portable. Setting up the keys is then the same on every host, and so is the user guide. It is also more convenient: a key can be changed from the app, on any device.
- **The price:** code that handles secrets, which has to be right.

### Keeping manual fixes per item
`#optional`

Not thought through: when a manual stage's input changes for only some items, keep the fixes on the items whose input didn't change, and drop only the others, instead of dropping the whole stage (§5.5). Well-meant, but it makes the behaviour harder for the user to understand: which fixes survive a re-run would depend on details of the input.

### Forking a project
From a given stage: a new, separate project that starts with the original's pipeline up to that stage. Each project keeps its own linear history. Behind the scenes, the fork reuses the original's stage outputs without duplicating them (§2, §5.4, §5.8: a fork copies the pipeline entries up to its stage, and the issue counter, and no stages or outputs).
- **The statistics with forks** (the project owner's thought, 2026-10-30): a manual stage a fork shares with its original counts in both, each with the stage's whole work time and its own page count (Effort, "Average manual work per page"): what matters is the effort a new score needs, and the shared stage's work was needed for both. The statistics' queries find a project's stages by the project they were created in (`created_in`) or its pipeline; a fork's shared stages were created in the original, so they need a look whenever forks are built.

### Timeouts for LLM calls
`#decision` `#owner`

Every LLM call has a timeout, stopped and recorded by the Worker (built 2026-11-14, `docs/llm.md`, "Timeouts"), but its values are placeholders: very generous, 60 minutes for every LLM step and 10 for a config's Test (`LLM_TIMEOUT_MINUTES` in `apps/worker/src/llm/timeouts.ts`). **Decided** (the project owner, 2026-11-09): use the app for a while first, then choose a reasonable timeout for each kind of call from the recorded calls' times (their `started_at` and `finished_at`); then only the constants change. Per step today; if the times say a provider or an effort needs its own, `llmTimeoutMs` takes them too. Long calls are normal: a `layout` of 3 pages with Gemini 4 Argon at medium effort took 21 minutes (2026-11-09).

### Gemini's `extract`: an early empty answer, and the new schemas
`#next` `#bug` `#owner`

Recent runs of `extract` with Gemini (the project owner, around 2026-11-13):
- **The 524s are solved:** a call that thought for longer than Cloudflare's 125 seconds went through, kept alive by the streamed thought summaries (`includeThoughts`, `docs/llm.md`, "Calling the providers").
- **A call answered early with invalid or empty JSON.** To inspect: its call record (the stored raw response, the stop reason, the tokens), to find out whether the stream was put together wrongly (`mergeChunks`), the answer cut short, the model refused, or something else.
- **A call got the voices' descriptions wrong,** which led to the descriptions on every schema's fields (2026-11-13, `docs/llm.md`, "Descriptions in the schemas"). To test: `extract` again with Gemini on the new schemas, after deploying.

The calls' times are data for "Timeouts for LLM calls", and the run is the measurement "Measure the Worker's CPU time per LLM request" still needs with a real, streamed model.

### Replay fixtures of real projects
`#next` `#next-release` `#owner`

The replay tests are built (2026-11-15, §12, "Replay tests run in a real browser, not in Node"), with one fixture made with the fake model (`fixtures/replay/fake.s3l`). Left:
- **The project owner's projects:** the first, of one page, is in (2026-12-02): `fixtures/replay/bach_cello_suite_I_prelude-opus_5_5.s3l`, the Cello Suite's Prelude run with Opus 5.5, with a `fix_layout` and a human review, its snapshots made. It was run before the code review changed the stored format, and patched by hand in four commits, each saying what and why (stored choices naming their step, `5da579d`; issues stored with the systems their boxes are on, `ce412f2`; the second `apply_review`'s answers for systems 9 and 10 merged into one call's, as the current code asks them); the music and the MEI are the recording's. **Skipped since `layout`'s second design** (2026-12-05): recorded with the first, it can't answer the new questions (task "Record the cello fixture again"), so the replay runs only the fake fixture until then. Left: a second project, of about five pages, run with the current code, once there is one.
- **The fake fixture's human review needs nothing applied** (its answer is the one already applied), so the `apply_review` after it makes no calls and its replay isn't really exercised; a real project's will be.

### Scenario tests with the fake model
`#optional`

What the replay can't cover (§12): replacing, adding and dropping stages in ways the fixture never had: an extra review, a manual stage dropped at its turn, a config changed in the middle. With the fake model, in the same Playwright setup as the replay (`scripts/appServers.ts`), scripting stories of `docs/manual-tests.md` and checking the pipeline's state after each step; some stories could move from the hand to these.

### The model configs' list on the settings page
`#decision` `#style`

Proposed by the project owner (2026-11-09). The list of model configs gets long very quickly, and the other settings were below it. **Tried** (2026-11-14, built as an experiment of the project owner's: `docs/project-view.md`, "The menu and its pages"): the configs on a tab of their own, "Model configs", beside "General"; sorting (newest first by default, oldest first, by name either way) and a filter by provider and by model. Left, after trying it:
- **Keep the experiment, change it, or undo it.**
- **To decide: whether the default config stays at the top** regardless of the order (today it doesn't; its badge says which it is).
- **To decide: a more compact view of each config,** with a way to see all its details: the card expanded in place, or a view of its own.
- **Whether the order and the filter are remembered** (on this device, as the theme is) rather than forgotten when the page is left.
### Check what stopped calls cost at the providers
`#owner` `#manual-test`

Stopping a stage cancels its LLM call down to the provider, and records the call as stopped, of unknown cost (built 2026-11-13, `docs/llm.md`, "Stopped calls"). What is left needs real calls and the providers' consoles; each check is one cheap call: a stage started on a slow model (an `extract` at high effort), stopped after a few seconds.
- **On the deployed app, with the fake model `fake-slow`** (free): does the Worker learn that the browser went away (`enable_request_signal`), and does it live long enough to record it? Make a config with model string `fake-slow` on the Fake provider, start a stage, Stop after a few seconds: the Worker's log (Workers Logs) should show the `/llm` request ending at once, not after 30 s, and the call's row closed as stopped.
- **Per provider (Anthropic, Bedrock, Google AI Studio, Vertex AI, OpenRouter):** is the call cancelled at the provider (its console or logs show it stopped, not finished), and what is it billed: nothing, the tokens produced until the stop, or the whole answer? OpenRouter is said to pass the cancellation on for some providers only.
- **Per provider: can the usage so far be read after cancelling?** It usually comes at the end of the stream. If it can, record it and the cost so far instead of an unknown cost (`aborted` calls in `apps/worker/src/llmCalls.ts`).
- **If a provider bills the whole answer anyway,** say so somewhere the user sees it before stopping (the Stop button's tooltip, or the user guide).
