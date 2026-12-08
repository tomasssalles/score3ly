# Notehead centres and pitch guides: the experiment's throwaway code

The scripts of the pitch-guide and notehead-detection experiments of 2026-12-06 and 07 (`docs/tasks.md`, "Pitch guides"), kept as they were run, so that the implementation can start from code that worked. **Not part of the app, not tested, not maintained.** Subagents of Claude Code played the model; these scripts played the code. Paths are partly hard-coded; images were cut with ImageMagick and passed as raw 8-bit grayscale (`convert x.png -depth 8 gray:x.raw`).

- `guides.py`: draws the pitch guides on a stretch crop (`tint`, `ruler` or `both`), from the staff's five line rows measured by hand.
- `noteheads.ts`: the first notehead-centre draft (distance transform, cores of a head's size, clusters split at their peaks); fine on a clean engraving, poor on the old Consolations print.
- `stafflines.ts`: staff-line removal (each line followed, thin runs erased); with `LEDGERS=1`, ledger lines too.
- `templates.ts`: template matching on the line-free image: the page's notehead measured from clean heads, a filled template and a slit template. `HBAND=1` the horizontal don't-care band in the slit (the version kept), `MASK=1` the masked sweep, `ONE=1` (with `SLITONE=1`) the single-template trials, `PROBE="x,y;…"` the diagnosis by hand, a 7th argument (the image to draw on) for the debugging pictures.
  `node templates.ts <line-free.raw> <w> <h> <staff space px> <out.txt> [<image.raw>]`
- `fast.ts`: the kept method of `templates.ts` (two templates, the horizontal band), made faster with the same result: zones counted by rows of running counts, counting stopped as soon as a limit can't be met; `FILTER=1` skips positions that can't pass, by nearest ink and nearest paper, bounds derived from the slit template's limits (safe); `COARSE=1` tries the slit template every 2 px with looser limits first (not safe). `HOLE_MEASURED=1` makes the slit an inner ellipse measured from the holes of the page's clean hollow heads. A 6th argument writes a picture of the slit template.
- `render.mjs`: a Verovio rendering of a wrong reading, for the review experiment.
