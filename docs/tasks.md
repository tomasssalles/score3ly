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
- [Layout in two phases](#layout-in-two-phases)
- [Verify the prompts and schemas of `analyze`](#verify-the-prompts-and-schemas-of-analyze)
- [Verify the prompt and schema of `extract`](#verify-the-prompt-and-schema-of-extract)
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

`packages/prompts/src/layout.ts`: the texts, the rounds, what counts as a bar line and what a box must hold, before the first real runs.

### Layout in two phases
`#next` `#experiment` `#decision`

A redesign of `layout` (`docs/stages/layout.md`), discussed with the project owner from 2026-12-03 to 2026-12-05, tried in experiments, and **decided to be built** (2026-12-05). The decisions for building it come first; the notes after them are the discussion and the experiments they came from.

**Decided for the implementation** (the project owner, 2026-12-05):
- **The principle:** the model is the authority. Code's tricks (detection, proposals, snapping) are there to get the model to the right answer in as few calls as possible; whatever code computes is a suggestion the model sees and can overrule.
- **A new step version, `layout@2`** (§11); the old step stays for old projects. Re-runs of `layout` pay again.
- **`skew_analysis` stays:** it's free, and with the page already nearly straight the model's positions for missing staves are more meaningful. **Its rotation is the only one** (decided 2026-12-05): both phases show the page straightened as today, phase 2 as strips cut from it without any further rotation, and every position (staves, strips, boxes, bar lines) is in that one frame, which is also the output's.
- **All detection on ink runs on the page as `rasterize` makes it, never rotated** (the staves, and phase 2's proposal: the bar-line candidates, the start stroke and brace, the final bar line, the ink above and below, the snapping): rotation's bilinear resampling blurs faint, thin staff lines below what the detection sees (on Kinderscenen p. 6: 8 staves found unrotated, 5 after turning the page by 0.05°, 1 after the real straightening). Staves found there are converted into the straightened frame, and a missing staff's y from the model is converted back for the seeded search. A bar line is perpendicular to its system's staves, not vertical in the image, so strokes are read at right angles to the staves (where the staves lean, an upright column of pixels would cut across a bar line); only the resulting positions are converted into the straightened frame.
- **No local deskew per system** (decided 2026-12-05, after the experiments used one): a system's leftover angle after the page's rotation is tiny (under 0.1° on Kinderscenen, about 2–3 px across a system; about ±0.3° on the warped Consolations page, about 10 px), an upright box absorbs it with the crops' margins, and a second frame per system added conversions, resampling and drawings that depend on which frame the model saw, for nothing downstream used. Straightened system crops throughout the pipeline would be a bigger change, `extract`'s crops included, for which there is no evidence yet (task "Compare reading a straightened system with a slanted one"). Each staff's measured angle is kept in the output anyway, for such an experiment.
- **Phase 1, the staves:**
  - Code finds the staves on overlapping full-width strips, then again within the music's width (as `npm run staves -w packages/imaging` does), and draws each as a numbered band from its top line to its bottom line, with rulers on both sides.
  - The model judges every band (`good`, `notStaff`, `off`), lists the missing staves by y, gives each staff's number of lines, and groups the staves into systems (lists of staff numbers).
  - **A staff with other than 5 lines fails the stage:** the score can't be transcribed (task "Staves with other numbers of lines than five").
  - Code drops what isn't a staff and searches again near each missing or off staff, with looser thresholds. A staff it can't confirm keeps the model's position, at the usual height, marked unconfirmed.
- **Phase 2, per system:**
  - The strip runs the full width of the straightened page, from the system above's lower staff to the system below's upper staff (or the page's edge), plus a margin. Its staves may still lean by the small leftover angle; code follows the lean wherever it uses the staff lines' rows.
  - Code proposes the box (left from the stroke joining the staves at the start, through the brace; right on the final bar line's ink; top and bottom from the ink attached to the staves) and bar-line candidates (strokes spanning the system).
  - The model gives the box's edges, a verdict per bar line (`good`, `notBarLine`, `off` with its x), and the missing bar lines. When it moves an edge past a printed bar line, it lists that line; code also checks an old edge the box has moved more than 0.02 past.
  - Code snaps vertical lines by the rules under "How snapping follows the model", the right edge included.
- **Both phases:**
  - Up to 3 rounds. Round 1 may be satisfied, since it already judges a drawing (code's). Prompt and drawings will be tuned if that leads to bad results.
  - A system or page still unsatisfied after round 3 is flagged with the model's note.
- **Fresh calls, not prompt caching:** each round is a new call with the instructions, the latest drawing, and a history in text.
  - **The history** holds every earlier round's answer with the model's own note for itself (e.g. "the line was cutting through the accent in the 3rd measure"), against jumping back and forth.
  - **It also holds code's actions,** in the model's terms, so that it can tell why the drawing differs from its answer. For example: "Bar line 3: you gave x = 0.208. Code found a vertical line spanning the whole system at x = 0.207 and moved the bar line onto it. If that line is not the bar line you meant, give your position again: code won't snap to that line again." The same for an edge snapped to the final bar line, a position kept as given (marked exact, or no line nearby), and a missing staff found or not found.
- **The prompts:**
  - **Inclusion:** every element of the system, tightly, nothing of the neighbours. **When unsure whether an element belongs to this system or a neighbour, include it:** later stages that read the music can ignore a neighbour's element, but can't guess one missing from the crop. Titles, headers, page numbers and piece numbers stay out.
  - **Conditions the model can see,** never imagined middle lines: a staff band shows white paper above its top line and below its bottom line, with the lines on its edges; a bar line lies inside its band; the system's content lies inside the frame, inside the bands' inner edges.
- **The drawings:**
  - Light magenta bands by multiply, about (255, 130, 255), their thickness proportional to the image's long edge.
  - The frame lies outside the box, its inner edges on the box's edges. Bar lines are centred on their positions.
  - Rulers on the sides, stubs of every line on them, and the bar lines' numbers on the rulers, not in the crop.
  - No stripes or scales (they seemed to confuse the model), and no several copies of an image (comparing worked, but it's expensive and probably not needed).
- **The output:**
  - **Per page:** the staves (centre, height, angle, number of lines, system, confirmed or not).
  - **Per system:** the box and bar lines, a flag and the model's note.
  - **What the rest of the pipeline reads** is today's format, unchanged: the boxes and bar lines on the straightened page. **Everything downstream stays unchanged:** the artifact "Layout" and its colours, `fix_layout`, `analyze`, `extract`, `engrave`.
- **Artifacts:** "Staves" (each page as the model last saw it in phase 1), "Systems" (each system's strip as the model last saw it in phase 2, a filmstrip), then "Layout" as today.
  - Only the last drawing, no history text for now.
  - An unconfirmed staff is drawn as the model saw it, with its number labelled like "7?" and a line under the view saying code didn't find it.
  - A system that ended unsatisfied gets the flag badge with the model's note.
  - The views are made from the stored outputs with `layout`'s own drawing code, cached on the device like any image.
- **Places of the calls:** phase 1 as `p3` with its rounds, phase 2 as `p3/s2` with its rounds (§12).
- **Replay tests:**
  - **A skip mechanism:** a file `fixtures/replay/<name>/SKIP` with the reason; the replay lists the fixture as skipped. The cello fixture is skipped until the project owner records a new one.
  - **The fake fixture** is made again (`npm run fixture:fake`), once the fake provider answers the new calls.
- **Tuning the detection** (the staves, phase 2's proposals): on test-set pages, hard ones (Kinderscenen, Für Elise's first edition, the Consolations, Clair de lune's last page) and clean ones. Variants are shown side by side to the project owner, whose judgement is the ground truth, one change at a time, and the chosen one is checked on all pages. Not tuned to one scan.
- **Docs:** `docs/stages/layout.md` gets the new design with its reasons, and a section "How we got here" with the lessons from the experiments that still teach something. The decisions here go there, and the task is deleted when done.
- **Open, to discuss** (the project owner, 2026-12-06):
  - **Severely skewed, derived by code** (a staff still leaning more than 1° after straightening, step 3): staves that code can't find have to be considered too, and a severe skew may itself be why code can't find them.
  - **Which artifact opens first:** the artifact view opens a stage's first artifact, so with "Staves" first a project whose latest finished stage is `layout` opens on "Staves", not "Layout" (step 4). Until now only `analyze` had more than one artifact.
  - **Braces in code's proposal:** the left edge should take in the brace or bracket at each system's start, or round 1 can never be enough. Code's walk left from the start stroke (columns with ink on 30% of the system's height, gaps of up to 3 columns) stops before a curved brace; **done** (2026-12-06, `LAYOUT_DETECTION_VERSION` 2): blobs of ink left of the start stroke, within 2 staff heights, joining at least two staves (75% of the rows from one staff's top line to a later one's bottom line), not touching the searched rows' edge (a border), at most 1.5 staff heights wide; the box starts at the leftmost. Braces and brackets are now inside wherever phase 1 found all of a system's staves; instrument names, measure and piece numbers stay out. One thing worse: Für Elise p. 2, system 5's bottom takes in faint specks below the brace. To be judged by the project owner on the drawings.
- **Open:** the colour config. The new artifacts "Staves" and "Systems" show the user the drawings in the chosen colour, so the user can judge it; its info text still needs writing.

**The experiments' code and prompts,** as they were run (throwaway, not maintained): `packages/imaging/scripts/layout-experiment/` and its README. The parameters that worked are there: ink darker than the paper's median by 35, strokes covering 90% of the system's height, the side checks of a start or end stroke, a blank gap of 0.7 staff heights for top and bottom, the crop margin of 0.01, the seeded search's thresholds. So is the prompts' wording that tested well.

**Implementation plan** (unlike the rest of this file, with checkboxes, at the project owner's request):
- [x] **Detection, tuned with the project owner:** done as a first version (2026-12-05, `packages/imaging/src/layoutDetection.ts`, drawn by `npm run layout-detection -w packages/imaging`), to be tuned further as the project owner judges the drawings: the staves by overlapping strips and the seeded search (`packages/imaging`), then phase 2's proposals (box, bar-line candidates, the right edge on the final bar line), each shown on test-set pages and adjusted until judged good.
- [x] **Drawings and prompts:** done (2026-12-05): `packages/imaging/src/layoutDrawing.ts` (`drawStaves`, `drawSystemStrip`, our own 5×7 bitmap font, `LAYOUT_DRAWING_VERSION` 1), `packages/prompts/src/layout2.ts`, `layoutStaves.ts`, `layoutSystem.ts` (one prompt version, `LAYOUT2_PROMPT_VERSION` 1, pinned in `versions.test.ts`; schemas of 1.6 and 2.2 KB, flat, not yet probed with a real call). Choices made where this task was silent, to review: an `off` staff carries the model's y too (a seed for code's search, and its position if unconfirmed); `exact` exists where code snaps (an `off` or missing bar line, the right edge); one `note`, for the model itself and, on the last round if not satisfied, for a person; each round's text also lists the drawn positions as numbers (may help precision, may encourage anchoring; easy to remove); the checks normalize the order and `satisfied` rather than refuse; phase 1's bands are the staves' own height, phase 2's 0.25% of the long edge; the artifacts reuse the same drawings ("7?" in the pixels, the note about it as UI text); a page without music answers no staves and no systems. As planned: the bands by multiply, the rulers with stubs and labels, the staff bands and the frames (`packages/imaging`); the two phases' prompts, schemas and history texts (`packages/prompts`), with their version tests.
- [x] **The stage, `layout@2`:** done (2026-12-05), not yet run end to end in a browser (step 5's fake fixture will). `apps/web/src/runLayout2.ts`, `layout2.ts` (logic, output types, snapping rules), `layout2Detect.ts` (pixels, in the page-image worker), `layoutImages.ts` (drawings by recipe), `layoutConfig.ts` (the colour option, "Colour of the drawings", default `#ff82ff`). Choices to review: the stored version is **4** (`LAYOUT2_VERSION`; 2 and 3 were already used by the first design's changes), and since stages always ran the current code, `runners.ts` now runs the old `runLayout.ts` for a stage stored below 4 (an old project's failed or interrupted `layout` retried), the new one for planned stages; lines are remembered by identity across rounds; code's proposed bar lines and its right edge count as already snapped; bar lines closer than 0.005 are merged; the old-edge check also needs staff lines on both sides of the stroke (or widening the box to an instrument name would add a bar line at the brace); severely skewed is derived (a staff still leaning more than 1° after straightening), not asked; the page's flag covers phase 1 and every system, its note says which; an unconfirmed staff gets the median height and angle of the staves found; the fake provider accepts code's staves (in pairs) and proposals. `fix_layout` carries the new fields along unchanged, so its outputs' `systemDetails` may not match edited systems (nothing reads them there). As planned: both phases' loops with fresh calls and their places, the snapping and its memory, the old-edge check, the failure on staves without 5 lines, the outputs, the flags; the fake provider's answers; unit tests.
- [x] **The artifacts** done (2026-12-05): `apps/web/src/layoutDrawings.ts`, `LayoutDrawingsView.tsx`, from version 4 only; the stage ran end to end with the fake model in the browser for the first time, without errors (on Bendel's page code missed the last system's treble staff: a case for tuning the detection). Choices to review: since "Staves" comes first, a project whose latest finished stage is `layout` now opens on "Staves", not "Layout"; the line under a page reads "Staff 7 wasn't found on the page: it is drawn where the model put it."; the badge is "Layout"'s ("Flagged for a check: …"); in narrow mode the first item's badges now stop short of the floating close button (also on "Layout", where the button covered them). As planned: "Staves" and "Systems", with the unconfirmed staves and the badges.
- [x] **Replay:** done (2026-12-05): `fixtures/replay/<name>/SKIP` (`scripts/replay.ts`), the cello fixture skipped with its reason, the fake fixture made again (`npm run fixture:fake`: 9 staves, 5 systems on Bendel's page, the last system's treble staff missed by detection, so the fake model's system 5 has one staff; 8 `layout` calls, none flagged) and replayed clean; the snapshot tests pinning the fixture's requests (`keySnapshots`, `requestKeySnapshots`, `llmRequestSnapshots`, `adapterRequests`) and `importLimits.test.ts` updated for the new fixture. As planned: the skip mechanism, the cello fixture skipped, the fake fixture made again and its snapshots.
- [ ] **Docs:** `docs/stages/layout.md` with "How we got here", the overview's summary (§6), `docs/manual-tests.md` where a story is out of date; this task deleted, and whatever is left (the colour config) as tasks of its own.
- [ ] **A real run** with Opus 5.5 on test-set pages, by the project owner.

**Why.** In the Cello Suite's fixture (one page, Opus 5.5), `fix_layout` changed only two box tops. System 2's top cut through high notes in measure 7, and system 6's cut off a fermata and the tops of slurs. The crops' margins would have saved system 2 but not system 6. The model said `satisfied: true` with no note, so these were confident mistakes. What went wrong:
- the first round's y positions drifted further down the page system by system (system 12 off by almost 0.09);
- the boxes followed each system's typical height and missed isolated peaks;
- a thin line across noteheads above a staff looks like a ledger line, so the check round didn't see the cuts;
- the check judged every edge of 12 boxes at once on a downscaled page.

**The idea.** Two phases. The whole page only for what needs the whole page (how many systems, in what order, roughly where), and the fine work on crops of each system at near full resolution.

**Phase 1, whole pages: one line per system.**
- The model gives, for each system, one y coordinate: a horizontal line at the vertical middle of the system's staves. It also says whether the page is severely skewed. No boxes, no bar lines.
- Good enough means exactly one line per system, and, for each line, at least one staff line of its system above the band and one below it that the band doesn't touch. The number and the order of the systems can't be fixed in phase 2, so they must be right here. This is something the model can see. The first version ("at least 2 staff lines above the line and 2 below", with the band standing for its middle line) asked it to imagine a line it can't see, and in the experiment it was satisfied with two bands that touched the second staff line.
- A ruler on each side of the page, from 0 to 1 in the page's own fractions, with ticks every 0.01 and labels every 0.05 or 0.1. It makes the page wider, but phase 1 uses only y. Reading a labelled tick is easier than estimating a fraction of a page, so fewer rounds should be needed.
- Up to 3 rounds, as today (`LAYOUT_ROUNDS`); at least 2, since the first answer always needs its check.
- The output is much shorter and the task much easier than today's.

**Phase 2, per system: the tight box and the bar lines.**
- The crop for system n (counting the page's systems) runs the full width of the page. Vertically, from phase 1's line of system n − 1 (or the page's top, for the first system) to the line of system n + 1 (or the page's bottom, for the last), plus a margin on each side, added by code. Anything of system n lies between its neighbours' staves, so the crop holds all of it, with parts of the neighbours beside it. The margin makes up for phase 1's looser condition (one staff line clear on each side of the band).
- The model gives the box (all 4 sides) and every bar line inside it, in the crop's fractions, converted to the page's by code.
- Rulers on both axes. Up to 3 rounds, at least 2.
- **Rules for the box, in priority order:** (a) every element of this system is inside the box; (b) the box is tight around them; (c) the box holds nothing of the neighbouring systems, as far as (a) and (b) allow. A neighbour's element inside the box is a reason to look again, since usually the edge is in the wrong place. But it isn't wrong in itself: systems may overlap where their symbols interleave.
- Code can flag systems whose left or right edge is far from the page's others (not an indented first system), since each system is judged alone.
- **Cost:** up to 3 calls per system instead of 3 per page, roughly $0.02–0.08 per system with Opus 5.5 (from the fixture's token counts). Quality first; savings are looked at after.

**The drawing, the same in both phases.**
- Every drawn line is a thick band, laid over the page by **multiply** (`page × colour`), not alpha blending. Paper takes the colour, while ink stays black and keeps its contrast: a printed bar line stays a black line inside the band, and a notehead cut by a band's edge is black on both sides of the edge. Alpha blending would turn the ink under the band towards the colour, hiding exactly what is to be judged.
- **The band's middle is at the coordinate** the model gave, for every kind of line.
- **Phase 1** continues its lines into the rulers on both sides. **Phase 2** doesn't continue its lines across the crop: edges and bar lines extended through the neighbours' music would confuse what is inside the box. Instead, each line gets a short stub of the same band on the ruler at its coordinate, in the same order as the lines.
- **How the prompt asks to read the bands,** in terms of what the model can see, never an imagined middle line: a phase 1 band leaves at least one staff line of its system clear above it and one below; a bar line's band holds the printed bar line inside it. For a box, the system's content goes tightly inside the frame, inside the bands' inner edges. Code then moves each edge inward by half the band's thickness (in fractions, per axis), so the stored box is tight around the content, and the crops' margins stay entirely code's. A tight box matters: it decides which system an issue belongs to, and in many scores neighbouring systems nearly touch. The experiment checks that the outermost ink of each system ends up inside the final box; if the model aims the band's middle at the content instead, this rule cuts half a band off.
- **Thickness:** proportional to the long edge of the image sent, not fixed pixels. First guesses: about 0.4% in phase 1 (8–10 px on a page of about 2500 px, a bit under a staff space) and about 0.25% in phase 2 (about 6 px, a third of a staff space). To be settled in the experiment.
- **The colour is a config option of the stage.** The default is a light magenta, about (255, 130, 255). Colour scans are sent in colour (`docs/images.md` §8.1), and no single colour is safe on every one (Kinderscenen: yellowed paper, blue borders). Its info text says to pick a light colour that doesn't appear on the pages: it must stand out from everything printed, and a light colour keeps the ink under it readable. Part of the stage's config, so a change runs the stage again.
- **The artifact "Layout" uses the same drawing,** so the user sees what the model saw, and can tell when the colour is the problem. `fix_layout`'s editor keeps its own colours, selection and handles.

**A first experiment** (2026-12-04, the cello page; a subagent of Claude Code, Opus 5.5, played the model, with its own way of being asked, so not the API's requests):
- **Phase 1:** 2 rounds. All 12 lines lay on the right staves already in round 1; the old `layout`'s first round had drifted by up to 0.09. But the bands of systems 7 and 8 touched the second staff line and the model was satisfied anyway, which led to the visible condition above.
- **Phase 2,** run on systems 1, 2, 6 and 12 (the two `fix_layout` fixed, the indented first one, the last one): all satisfied after 2 or 3 rounds, and almost perfect, as judged by the project owner. System 2's high notes and system 6's fermata were inside their boxes, which were tight to within a few pixels at 300 dpi. The bar lines were within about 0.002 of the printed ones, except system 6's last inner bar line, off by 0.007 (which led to "the bar line inside the band" above).
- **Open:** system 1's box included the movement's title, "Prélude.", above the staff, because the prompt asks for tempo marks to be included. The prompt has to say which headings belong to a system.

**A second experiment** (2026-12-04, Kinderscenen p. 6, "Hasche-Mann": 5 piano systems on a yellowed colour scan with decorative borders; the same setup, with the visible conditions, crops reaching 0.01 of the page's height past the neighbours' lines, and the prompt saying titles don't belong to a system). Not deskewed first, which a real run would do. The project owner judged it as working well:
- **Phase 1:** 2 rounds, all 5 lines right.
- **Phase 2:** systems 2–5 satisfied after 2 or 3 rounds. System 1 wasn't satisfied after 3 rounds: it kept raising its top edge towards the M.M. mark and flagged it for a person, asking whether it should include it but not the title. The M.M. above system 1 and a stem above system 3 were left just outside their boxes. That is harmless: `extract`'s crops' margins take them in, and `analyze` reads tempo marks from the whole page.
- **Bar lines are the hardest part:** often a little off, but in both experiments never by enough that a stretch crop (with its margins of half a neighbouring stretch) would miss anything.

**A further idea: the model and code cooperating** (brainstorming with the project owner, 2026-12-04; not decided). The model judges and labels, which it does reliably; code measures the ink, which it does exactly. A first step towards it: in phase 1, a line within each staff instead of one per system, with the staves grouped into systems, which gives both the crops and a reference for detecting the staves.
- **Phase 1, the staves:**
  - Code detects the staves and draws each one as a numbered band from its top line to its bottom line, laid over by multiply, so the whole staff sits on magenta and its ink stays black.
  - The model judges every numbered staff on its own: real and well placed; not a staff; or real but off. It also gives the staves code missed (a rough y), and the systems as lists of staff numbers (`[[1, 2], [3, 4], …]`: the numbers are labels it sees on the page).
  - Code acts on that: it drops what isn't a staff, searches again around a staff that is off (a wider window, or following its lines in pieces along x on a warped page), and does a seeded search around each missing one. It draws the result again, and so on, until the model has no corrections or a round cap is reached. A staff code can't confirm keeps the model's rough position, marked as such.
  - The result: every staff fairly precisely, with its angle, its ends and its spacing (the five lines follow from the top and bottom ones), and the systems' grouping. False positives can't get in, since the model judges every staff, and a miss costs nothing.
- **How the model judges a staff band:** at the top line, white paper above it and magenta below it; at the bottom line, magenta above and white below. A band that is off shows a strip of magenta outside the staff or a white strip inside it. A wrong angle, or a staff curving on a warped page, shows as the lines drifting out of the band along the staff. A band ending early, or running past the staff, shows where code thinks it ends.
- **Per-item verdicts rather than one `satisfied` flag:** in the first experiment the model accepted a whole drawing confidently. An answer for every numbered item makes it look at each one.
- **Phase 2, per system, with the staves known:**
  - Each system is deskewed locally, by its own staves' angle, which helps pages whose angle drifts (the Consolations).
  - Code proposes the box and the bar lines. Left and right edges come from the staves' ends; top and bottom from the ink above and below the staves, which ink belongs to which system staying the model's call. Bar line candidates are vertical strokes spanning exactly from a staff's top line to its bottom line, or across all the system's staves; stems rarely do either.
  - The model says which candidates aren't bar lines, where bar lines are missing, and adjusts the positions of the bar lines and the box's edges.
- **To watch:**
  - **Anchoring:** a model shown a decent suggestion tends to accept it. The per-item verdicts are the main defence; code could also mark what it is unsure of (a faint staff, a candidate that only nearly spans its staff), for the model to look at first.
  - **Local deskewing changes what `layout` stores:** a box and an angle per system, instead of one angle per page; `extract`'s crops cut from a region rotated by its system's angle; and everything else that reads the layout (`analyze`'s drawing, `engrave`'s facsimile zones, the views).
  - **What code has today:** `findStaves` gives each staff only its rows where it crosses the page's centre, and `measureLine` the ends of at most 5 staff lines, to a strip's width (about 2% of the page). The ends of every staff, precisely, need new code, e.g. following each line from the middle outwards, seeded by the model's positions.
- **Later, after the first experiments:** one-line staves (percussion), and what to do going forward with a staff that stays imperfectly aligned.

**Experiments of the cooperation** (2026-12-04 and 05, Kinderscenen p. 6, the same setup: a subagent as the model, scripts as the code; the page the overlapping-strips script, `npm run staves -w packages/imaging`, did worst on: 7 of its 10 staves found and a false one on the decorative border). Judged by the project owner as working really well, on a challenging scan where several rounds make sense.
- **Phase 1, the staves: 2 rounds, all right.**
  - Round 1: the model judged the 7 real staves good and the border band not a staff, gave the 3 missing staves within 0.005 of their true positions, and grouped all 10 staves into the 5 systems correctly, the missing ones included.
  - Code searched around the model's positions with looser thresholds than the app's (0.15 and 0.2 instead of 0.3 and 0.4, over ±0.06 of the page's height) and found all three.
  - Round 2: all 10 bands good.
  - Caveat: those settings were chosen on seeds read off the page by hand, before the model answered, so the run doesn't show how the search does on a seed further off.
- **Phase 2, per system, with code's proposals:**
  - **Local deskewing worked:** each crop was rotated by its own staves' mean angle, which drifts from 0.69° at the top of the page to 0.62° at the bottom.
  - **What code proposed:**
    - **The box's left and right edges** came from the strokes spanning the whole system (the line joining the staves at the start, extended left through the brace, and the final bar line). Following each staff line to its ends failed on this faded scan: faint, broken lines, stains and the ornamental border.
    - **Top and bottom:** the ink attached above and below the staves, up to a blank gap of 0.7 staff heights or halfway to the neighbouring staff.
    - **Bar-line candidates:** strokes covering 90% of the height from the top line of the top staff to the bottom line of the bottom staff.
    - **Ink** was anything darker than the paper (the crop's median brightness) by 35.
  - **Results:** systems 2 and 5 were accepted in one call, system 3 in two, systems 1 and 4 in three. Code had missed system 3's faint final bar line, so that box stopped at the last inner bar line. The model moved the edge out and listed the old edge as a bar line, as the prompt asked.
  - **An edge moved past a bar line:** when the model moves a box edge past a printed bar line, that line becomes an inner bar line. The current `layout` can't express this; the new version must handle it. The prompt asks the model to list such a line, and code checks the old edge too, but only when the new edge lies more than 0.02 beyond it: in system 4 the model only widened the edge to take in the same thick final bar line, and code first added that line as an inner bar line by mistake.
  - **A false bar line on purpose** (a stem at 0.611 in system 2, the strongest vertical stroke that isn't a bar line): rejected at once ("on note stems inside the third measure"). But the model then lowered the box's top from code's correct 0.197 to 0.245, cutting off an accent, and crawled back in steps (0.23, 0.215) without getting it right in 3 rounds.
- **What the experiments showed, and the ideas that follow:**
  - **The model sees that an edge is wrong and roughly where, but not by how much:** its corrections come in coarse steps (system 1's top towards the M.M. mark, system 4's right edge back and forth, system 2's top). Helper lines at fixed distances beside each edge were considered (the project owner) and set aside: too busy, with even more to attend to.
  - **The model is the authority** (decided, the project owner, 2026-12-05): code's tricks are there to help the model get the answer right in as few calls as possible, never to decide in its place. The app exists because code that handles every edge case of old scores (smudges, creases, ornaments, unusual notation) fails, where a vision model that understands the notation succeeds. So whatever code computes (a staff, a snapped edge, a candidate) is a suggestion the model sees and can overrule, and a position the model insists on is kept as it gave it.
  - **Dropped for that reason:** verdicts per edge with code finding the exact position (`cuts something` near a point, and code moving the edge past that blob of ink). There, code would have decided the final position.
  - **Zoomed insets of the critical places** (proposed, the next thing to try): beside the strip, the image of a check round carries enlarged views (3–4×, with a finer ruler) of each box edge where it runs closest to ink, and of each bar line. Code only chooses where to zoom and draws the views; the model reads the positions there. Its coarse steps (system 2's top: 0.245, 0.23, 0.215) came from judging a few pixels at the strip's scale; in an inset the accent and the band are large enough to place the edge in one go.
  - **Showing membership instead of edges** (an idea for later): code assigns the ink between the staves to this system or a neighbour and draws this system's ink in colour, everything else in black, with no frame. The model names the symbols in the wrong colour, and the box is the bounding box of the coloured ink. Blobs that touch across systems would need splitting or a manual choice.
  - **Colour can't carry positions:** a gradient background, with the model naming positions by colour, was considered and dropped. The model can name a colour's family and roughly how light it is, but it can't reliably tell slightly different shades apart side by side. Elements it must tell apart by colour need different hues, and preferably labels too.
  - **The right edge on the final bar line** (the project owner): the bar lines snapped to the ink were exact while the model's right edges were often a little off. So wherever a stroke spanning the system lies within 0.01 of the right edge, the edge goes to that stroke's right side, in code's proposal and in every answer of the model. A system that ends without a bar line keeps the edge as given. On the answers above it would have put every right edge exactly on the ink: system 3's 0.735 cut through the final bar line (snapped to 0.7425), and system 4's back-and-forth (0.7495, 0.742) would have stopped at 0.741 after round 2. In the proposal it moves each right edge out by about a pixel, to the ink's right side.
  - **How snapping follows the model** (the project owner, 2026-12-05), for each line (a box edge or a bar line), across the rounds; a snapped position is a suggestion like any other:
    - **Code remembers the positions the model has rejected** for that line: a snapped position the model then corrected.
    - **A big move** (more than about a staff space from where the line was): the model has found another line or edge, as with system 3's right edge. Code snaps again to the best stroke close to the model's coordinate, skipping rejected positions; with none, the model's coordinate stays.
    - **A small correction of a snapped position:** the snap hit the wrong ink. That position becomes rejected, and code snaps to the next-best stroke nearby, but only one in the direction the model moved; with none, the model's coordinate stays as given.
    - **Lines are matched between rounds** by order and nearness, so the memory follows each line. A bar line the model adds starts with no rejected positions.
    - **The model can mark a position "exact":** then nothing is snapped there.
  - **Labels on the rulers, not in the crop:** the bar lines' numbers, drawn above the frame, can hide ink (in system 2 a label sat right next to the accent that was cut). Beside each bar line's stub on the ruler they would cover nothing.
- **Experiments on placing an edge precisely** (2026-12-05, Kinderscenen p. 6). Two real mistakes of the model were shown again: system 2's top edge at 0.245, which cuts off the ink above the staff (the true top is 0.197, an accent over the last measure), and system 4's right edge at 0.7495, too loose (the final bar line's ink ends at 0.7405).
  - **Graduated scales, shown as code's proposal:** beside every band, stripes one step wide, alternating plain and magenta (0.01 of the strip's height for horizontal lines, 0.0025 of its width for vertical ones), running to the corners outside the box and stopping short of them inside; the prompt gave the steps and the stripes' coordinates. **Both wrong states were accepted unchanged** in round 1, `satisfied: true`; for system 4 the model wrote that "the right edge is hard to place exactly against the stripes". Without the stripes, the model had corrected both states when they were its own answers. So either the stripes clutter exactly the place being judged, or a layout presented as code's proposal is accepted too readily (anchoring), or both. One sample per case; repeating it without stripes, still as code's proposal, would tell the two apart.
  - **Five copies of the strip, differing only in the wrong edge** (an expensive setup, run to learn, not for production), shifted by one step each (system 2's top at 0.20, 0.22, 0.24, 0.26, 0.28; system 4's right at 0.7395, 0.7445, 0.7495, 0.7545, 0.7595), each labelled with its coordinate. The model picked the best and gave the exact edge, which could lie between or beyond them.
    - **Shuffled** (labelled A–E in random order): system 4 good (chose 0.7445, exact 0.7425, 0.002 loose); system 2 wrong (chose 0.22, exact 0.23): the model believed the highest marks reached 0.24 and never saw the accent at 0.197.
    - **In order, saying the edge moves by a fixed step from image to image** (the project owner: the point is that the model sees what each coordinate looks like on paper): system 2 now right in substance (chose 0.20, exact 0.205, which still clips about 3 px off the accent's tip, though its note said 0.20 holds it); system 4 about the same (chose 0.7445, exact 0.743, about 5 px loose). The system 4 subagent opened only images 1, 3 and 5, and said so.
    - **What it shows:** comparing copies of one image that differ only in the drawing works: "this one cuts the bar line, that one clears it" was judged right, and the model interpolated between candidates. The ordered sequence helped it find a mark the shuffled set let it miss. The final number is still a few pixels off. A prompt would have to make it look at every image.
- **Rounds today grow the conversation, uncached:** each check round of `layout` (`apps/web/src/runLayout.ts`) appends the drawn page and the check's text to the same request, after the model's answer, and sends it all again, with no prompt caching. The cello fixture's input tokens show it: 5,865, 11,487, 17,157, each round adding about one page image paid in full again.
- **Prompt caching or fresh calls is required** (decided, the project owner, 2026-12-05), even if the stage's algorithm doesn't change: either cache breakpoints, so that earlier rounds' images are read back at a twentieth of the price (each image written once at 1.25 times), or a fresh call per round, with only the latest drawing and a short summary of the previous answer. Both pay for each image about once, so the choice is about what the model needs to see: with fresh calls it no longer sees its earlier drawings. Only the shared instructions (about 1,500 tokens) could be cached across fresh calls.
- **Cost estimates for one piano page** (2026-12-05; Opus 5.5 at $4 and $20 per million input and output tokens, about 750 pixels per image token; 5–6 systems of 2 staves; a whole page sent as about 5,000 image tokens, a phase-2 crop, full width and staff to staff of the neighbours, as about 2,500; 300–600 output tokens per call; every round resending what came before, uncached, as today). Rough, to within about a factor of 1.5:

  | Per page | 2 rounds | 3 rounds |
  |---|---|---|
  | Current `layout` (whole page) | ≈ $0.10 | ≈ $0.20 (the cello fixture's page: $0.21) |
  | New, phase 1 (whole page with rulers) | ≈ $0.08 | ≈ $0.15 |
  | Phase 2, 1 image per round | ≈ $0.30 | ≈ $0.55 |
  | Phase 2, 3 images per round | ≈ $0.60 | ≈ $1.15 |
  | Phase 2, 5 images per round | ≈ $0.95 | ≈ $1.80 |

  So the two phases together cost about $0.40–0.70 per page with one image per round (2–3.5 times today's `layout`), and up to about $2 with five. With caching or fresh calls, phase 2 with 3 rounds drops to about half (about $0.30 with one image, $0.80 with five).
- **Not to overfit:** the detection behind code's proposals was tuned on this page while it was being built. The ink threshold, the side checks (a start stroke needs staff lines to its right, an end stroke to its left) and the 90% rule must be tried unchanged on other pages, ideally of other scores, before anything is built on them.

**Considered and dropped (2026-12-04):**
- `skew_analysis`'s staves as a check or as hints for the model: not reliable enough. On Kinderscenen p5 two staves were missed (too little of the page's width is music), on the Consolations p5 five (the page's angle drifts from −1.05° at the top to −0.50° at the bottom).
- A stage for each page's content window.
- Separate colour channels for page and drawing: vision encoders mix the channels in their first layer.
- Sending the page twice, with and without drawings.
- Dimming outside the box (it doesn't work for bar lines), and markers outside the box instead of lines.

### Verify the prompts and schemas of `analyze`
`#owner` `#next-release`

`packages/prompts/src/analyze.ts` (and `analyzeForm.ts`, `analyzeChecks.ts`, `places.ts`): the page and whole-score texts, the metadata fields and the observations' shape, the confidence levels, the places (systems and bar lines by their labels), and the checks, before the first real run.

### Verify the prompt and schema of `extract`
`#owner` `#next-release`

`packages/prompts/src/extract.ts` (and `music.ts`, `lensForm.ts`): the text, what each call is given (the system's crop and stretch crops, the neighbours, the observations, what is carried over from the previous system), the lens as the answer's schema, the issues it asks for, and the checks, before the first real run (`docs/stages/music.md`, `extract`).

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

Decided with the two-phase `layout` (the project owner, 2026-12-05; "Layout in two phases"): the model reports each staff's number of lines, and **if any staff hasn't five lines, the stage fails**: the score can't be transcribed. That covers the one-line percussion staves the scope includes (§1, "Percussion staves"), and staves of two or three lines, also used for percussion; tablature is outside the scope anyway. Supporting them would need:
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

Today a page is straightened once, by `skew_analysis`'s decision (§8.4), and `extract`, `review` and `apply_review` get upright crops of that page, whose systems may still lean a little: by the page's leftover angle, and, on a warped scan, by more towards the top or bottom (the Consolations: from −1.05° at the top to −0.50° at the bottom of one page). The two-phase `layout` measures each staff's angle and keeps it ("Layout in two phases"), so each system could be cut straightened by its own staves' angle, with one rotation from the rasterized page (the page's angle and the system's together: rotating twice would resample twice and blur more). The question: does a straightened system read better (pitches on the right lines and spaces, fewer misreadings), or does the rotation's blur (bilinear resampling, which spreads a thin line over two rows) cost more than the slant? Faint scans with a slant (Kinderscenen) and warped ones (the Consolations) are where it would show. The same systems, both ways, sent to `extract`, and the readings compared (`docs/evaluation.md`). Only if it helps: straightened crops in `extract` and the stages after it, which changes the crops' recipes, the facsimile zones and the issues' boxes on the pages.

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
- **Staves confirmed by the model** (discussed 2026-12-04, the project owner): if `layout` comes to know every staff precisely, with each staff confirmed by the model ("Layout in two phases", "the model and code cooperating"), the main objection above mostly goes away. The guides would then be drawn from those staves, not from a detection of their own.
- **Variants to try** (2026-12-04), none decided:
  - **The ruler beside the music** (above). Labelled by position (line 1–5, space 1–4, ledger positions above and below) rather than pitch names: the position doesn't depend on the clef, which code only learns from the model's reading. Its ledger ticks cover notes far above or below the staff.
  - **A faint tint on alternate spaces** of each staff, laid over by multiply so the ink stays black, so that "which line or space" is counted by colour rather than by following a thin line across the crop. The project owner's favourite, but it helps little for notes far above or below the staff.
  - **The tint continued a few ledger positions beyond the staff,** fainter. It covers more of the music.
  - **The ruler and the tint together:** they don't exclude each other, and each covers the other's weak spot.
- **The experiment then compares four versions of the same crops** (none, the tint, the ruler, both), on systems where the model misread pitches, notes with ledger lines in particular. It counts the readings that become wrong as well as those that become right, in case the guides confuse the model where it was right before.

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
- **The project owner's projects:** the first, of one page, is in (2026-12-02): `fixtures/replay/bach_cello_suite_I_prelude-opus_5_5.s3l`, the Cello Suite's Prelude run with Opus 5.5, with a `fix_layout` and a human review, its snapshots made. It was run before the code review changed the stored format, and patched by hand in four commits, each saying what and why (stored choices naming their step, `5da579d`; issues stored with the systems their boxes are on, `ce412f2`; the second `apply_review`'s answers for systems 9 and 10 merged into one call's, as the current code asks them); the music and the MEI are the recording's. Left: a second project, of about five pages, run with the current code, once there is one.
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
