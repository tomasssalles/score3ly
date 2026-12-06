// `layout@2` (docs/stages/layout.md): what both phases share. Phase 1 (layoutStaves.ts) judges the
// staves code found on a page and groups them into systems; phase 2 (layoutSystem.ts) judges each system's box and bar
// lines on its strip. The model is the authority: code's detection, proposals and snapping are suggestions drawn for
// it to judge. Each round is a fresh call with the instructions, the latest drawing, and the history in text: every
// earlier answer with the model's note for itself, and what code did with it, in the model's terms.

// Raise whenever a text, a schema or a check of either phase changes.
export const LAYOUT2_PROMPT_VERSION = 2;

// Rounds per page (phase 1) and per system (phase 2): round 1 judges code's drawing, so it may already be satisfied.
export const LAYOUT2_ROUNDS = 3;

export const LAYOUT2_MAX_OUTPUT_TOKENS = 16_000;

// A position as the texts write it: a fraction with at most 4 decimals.
export const layoutPosition = (f: number) => String(Math.round(f * 10_000) / 10_000);

// The bands, in the colour the stage's config picked, by its name ("magenta": light magenta bands).
export const bandsText = (color: string) =>
  `Code draws on the image with light ${color} bands, laid over it by multiplying: the paper under a band takes its colour, and the ink stays black, so a printed line inside a band can still be seen.`;

// The round's own instructions: round 1, a later round, the last.
export function roundText(round: number, what: string): string {
  if (round === 1) return `This is round 1 of ${LAYOUT2_ROUNDS}. The drawing shows ${what}.`;
  const last = round === LAYOUT2_ROUNDS;
  return (
    `This is round ${round} of ${LAYOUT2_ROUNDS}${last ? ", the last" : ""}. Your earlier answers and what code did with each are below; the drawing shows the result, numbered afresh.` +
    (last
      ? ` This is the last round: if it still isn't right, give your best version, "satisfied": false, and say in the note what is still wrong, for a person to fix.`
      : "")
  );
}

export const NOTE_DESCRIPTION = `For yourself in the next round, which won't see this drawing: what you saw and what you changed or would watch, briefly. In the last round, if not satisfied: what is still wrong, for a person to fix. "" if there is nothing to say.`;

// The answer as the history quotes it: its JSON without the note, which follows on a line of its own.
export function quotedAnswer(answer: { note: string }): string {
  const { note, ...rest } = answer;
  return `Your answer: ${JSON.stringify(rest)}\nYour note: ${note ? JSON.stringify(note) : "(none)"}`;
}
