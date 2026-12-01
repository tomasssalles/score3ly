import { test } from "node:test";
import assert from "node:assert/strict";
import PDFDocument from "pdfkit";
import SVGtoPDF from "svg-to-pdfkit";
import createVerovioModule from "verovio/wasm";
import { VerovioToolkit } from "verovio/esm";
import { forPdfkit } from "./verovioSvg.ts";

const MEI = `<?xml version="1.0"?><mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><meiHead><fileDesc><titleStmt><title/></titleStmt><pubStmt/></fileDesc></meiHead><music><body><mdiv><score><scoreDef><staffGrp><staffDef n="1" lines="5" clef.shape="G" clef.line="2" meter.count="4" meter.unit="4"/></staffGrp></scoreDef><section><measure n="1"><staff n="1"><layer n="1"><note pname="c" oct="5" dur="4"/><note pname="d" oct="4" dur="8"/><note pname="e" oct="4" dur="8"/><note pname="f" oct="4" dur="2"/></layer></staff></measure></section></score></mdiv></body></music></mei>`;

async function svg(): Promise<string> {
  const toolkit = new VerovioToolkit(await createVerovioModule());
  assert.ok(toolkit.loadData(MEI));
  return toolkit.renderToSVG(1);
}

// What pdfkit writes for a page: its content stream, uncompressed.
function pdfContent(page: string): Promise<string> {
  const pdf = new PDFDocument({ size: "A4", margin: 0, compress: false });
  const chunks: Buffer[] = [];
  pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<string>((resolve) => pdf.on("end", () => resolve(Buffer.concat(chunks).toString("latin1"))));
  SVGtoPDF(pdf, page, 0, 0, { width: 595.28, height: 841.89 });
  pdf.end();
  return done;
}

// Found 2026-12-01 (the project owner, `npm run eval:engrave`): the engraved PDFs had no staff lines and no stems.
// Verovio strokes its lines through its style sheet (`path, rect, … {stroke:currentColor}`), which svg-to-pdfkit
// doesn't read, so every line was drawn with no stroke.
test("Verovio's lines are stroked in the PDF", async () => {
  const content = await pdfContent(forPdfkit(await svg()));
  // A stroked path ends with S (stroke) or B (fill and stroke); one with no stroke, with f (fill).
  assert.match(content, /\n[SB]\*?\n/, "no stroke operator in the page");
});

// The rules forPdfkit turns into attributes are Verovio's style sheet as it is today: a new rule, or a changed one,
// fails here, to be added there.
test("Verovio's style sheet is the one forPdfkit knows", async () => {
  const sheet = (await svg()).match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? "";
  const rules = sheet.replace(/#[\w-]+ /g, "").split("}").filter(Boolean).map((rule) => rule + "}");
  assert.deepEqual(rules, [
    "g.ending, g.fing, g.reh, g.tempo {font-weight:bold;}",
    "g.dir, g.dynam, g.mNum {font-style:italic;}",
    "g.label {font-weight:normal;}",
    "ellipse, path, polygon, polyline, rect {stroke:currentColor}",
    "g.cursor {fill:dodgerblue; color:dodgerblue;}",
    "g.cursor.chord {fill:limegreen; color:limegreen;}",
    "g.placeholder {visibility:hidden}",
  ]);
});
