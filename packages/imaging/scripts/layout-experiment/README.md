# The two-phase layout experiment: its throwaway code and prompts

The scripts and prompts of the experiments behind `layout`'s second design (`docs/stages/layout.md`, "How we got here"), 2026-12-03 to 05, kept as they were run, so that the implementation can start from code and wording that worked. **Not part of the app, not tested, not maintained.** A subagent of Claude Code played the model, answering from the images alone; these scripts played the code.

They were run from a scratchpad folder: paths are partly hard-coded (`/home/user/score3ly/...`, `<folder>`), and the page images were taken from the PDFs beforehand (`pdfimages -f 6 -l 6 -png testset/schumann_kinderscenen_first_edition.orig.pdf k6` for Kinderscenen p. 6, `pdftoppm -r 300` for the cello page). Drawing is done with ImageMagick (`convert`); the TypeScript runs with `node`.

## `first/`: the first two-phase version (one line per system, then a box per system)
- `mk-cello.py`, `conv-cello.py`: the cello page (`phase1 <out> [y,…]` draws the page with rulers and a band per line; `phase2 <out> <ytop> <ybot> [answer]` a strip with rulers on all sides and the answer's frame and bar lines; `conv` turns an answer into page fractions, shrunk by half a band, beside the project owner's `fix_layout`).
- `mk.py`: the same for any page (`PAGE=<png>`), with the margins added to the strips (0.01 of the page) and Claude's image limit.

## `cooperation/`: the model and code cooperating (Kinderscenen p. 6)
- Phase 1: `draw.py` draws the staves found (`staves.json` of `npm run staves -w packages/imaging`) as numbered bands, with rulers; `seeded.ts` searches for a staff near the model's y (`LINE=0.15 STAFF=0.2 node seeded.ts <pdf> <page> '[y,…]' <left> <right> 0.06`).
- Phase 2: `prep2.py` makes each system's crop, deskewed by its staves' mean angle, and code's proposal (box from the strokes spanning the system, the brace, the ink above and below; bar-line candidates; the right edge on the final bar line's ink). Ink is darker than the crop's median by 35. `draw2.py` draws a layout on the crop; `apply2.py` applies the model's answer (bar lines snapped within 0.01; an old edge the box moved more than 0.02 past checked for a bar line; the right edge snapped to the final bar line); `draw3.py` the variant with graduated scales, which didn't help.

## `prompts/`
- `first-phase1.txt`, `first-phase2.txt`: the first version's prompts, with the visible conditions (Kinderscenen run); `first-phase2-cello.txt`: the earlier wording of the cello run.
- `cooperation-phase1.txt`, `cooperation-phase2.txt`: the cooperation's prompts (`{WHERE}`, `{BOX}`, `{PATH}` filled per system).
- `cooperation-phase2-scales.txt`: with the scales described; `five-ordered-copies.txt`: five copies of a strip, the edge moved by a step each.
- `messages.txt`: the follow-up messages of the rounds.
