// Verovio's SVG made fit for pdfkit (svg-to-pdfkit), which reads no style sheet.

// Verovio 6.4 draws a placeholder (a dot) for each milestone (a system break, a section's start) and hides it with its
// style sheet (`g.placeholder {visibility:hidden}`); svg-to-pdfkit would draw it. The same, as an attribute it reads.
export function hidePlaceholders(svg: string): string {
  return svg.replace(/(<g [^>]*class="[^"]*\bplaceholder\b[^"]*")/g, '$1 visibility="hidden"');
}
