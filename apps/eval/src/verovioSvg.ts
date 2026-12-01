// Verovio's SVG made fit for pdfkit (svg-to-pdfkit), which reads no style sheet: Verovio's style sheet rules that
// matter in a PDF, written as the attributes svg-to-pdfkit reads. Its rules are pinned by verovioPdf.test.ts, so a new
// one in a later Verovio is noticed.

// Verovio 6.4 draws a placeholder (a dot) for each milestone (a system break, a section's start) and hides it with its
// style sheet (`g.placeholder {visibility:hidden}`); svg-to-pdfkit would draw it. The same, as an attribute it reads.
export function hidePlaceholders(svg: string): string {
  return svg.replace(/(<g [^>]*class="[^"]*\bplaceholder\b[^"]*")/g, '$1 visibility="hidden"');
}

// `ellipse, path, polygon, polyline, rect {stroke:currentColor}`: staff lines, stems, bar lines, ledger lines and the
// like give only a stroke width; without it they are drawn with no stroke at all. An element's own stroke is kept.
function strokeLines(svg: string): string {
  return svg.replace(/<(ellipse|path|polygon|polyline|rect)\b([^>]*?)(\/?)>/g, (tag, name: string, attrs: string, end: string) =>
    /\sstroke=/.test(attrs) ? tag : `<${name}${attrs} stroke="currentColor"${end}>`,
  );
}

// `g.ending, g.fing, g.reh, g.tempo {font-weight:bold}`, `g.dir, g.dynam, g.mNum {font-style:italic}` and
// `g.label {font-weight:normal}`, on the groups that have those classes.
const GROUP_FONTS: [RegExp, string][] = [
  [/\b(ending|fing|reh|tempo)\b/, 'font-weight="bold"'],
  [/\b(dir|dynam|mNum)\b/, 'font-style="italic"'],
  [/\blabel\b/, 'font-weight="normal"'],
];

function groupFonts(svg: string): string {
  return svg.replace(/(<g [^>]*class="([^"]*)")/g, (open, _all: string, classes: string) => {
    const added = GROUP_FONTS.filter(([pattern]) => pattern.test(classes)).map(([, attribute]) => attribute);
    return added.length ? `${open} ${added.join(" ")}` : open;
  });
}

// Verovio's cursor rules (`g.cursor`) are for an interactive page and never in an engraving, so they are left out.
export function forPdfkit(svg: string): string {
  return groupFonts(strokeLines(hidePlaceholders(svg)));
}
