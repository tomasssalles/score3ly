// accidentals-fonts.ts <out.json> (2026-12-11, the plan "Detecting accidentals" in the task "Pitch guides"): the five
// accidentals drawn by Verovio in each of its fonts, at 20 px per staff space, as black-and-white glyphs: for each font
// and kind, the glyph's pixels (rows of 0/1), its box, and where the note's staff position (its vertical centre on the
// staff) lies in it. Rendered in Chromium (Playwright), Verovio's SVG drawn on a canvas.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright";
const require = createRequire(import.meta.url);
const verovio = require("verovio");
const FONTS = ["Leipzig", "Bravura", "Petaluma", "Leland", "Gootville"];
const KINDS: [string, string][] = [["sharp", "s"], ["flat", "f"], ["natural", "n"], ["doublesharp", "x"], ["doubleflat", "ff"]];
const SP = Number(process.env.SP ?? 20);
const notes = KINDS.map(([, a], i) => `<note xml:id="n${i}" dur="4" oct="4" pname="b"><accid accid="${a}"/></note><rest dur="4"/>`).join("");
const mei = `<?xml version="1.0" encoding="UTF-8"?><mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><music><body><mdiv><score><scoreDef meter.count="20" meter.unit="4" meter.form="invis"><staffGrp><staffDef n="1" lines="5" clef.shape="G" clef.line="2"/></staffGrp></scoreDef><section><measure n="1"><staff n="1"><layer n="1">${notes}</layer></staff></measure></section></score></mdiv></body></music></mei>`;
await new Promise<void>((r) => { verovio.module.onRuntimeInitialized = () => r(); });
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = await browser.newPage();
const out: Record<string, Record<string, unknown>> = {};
for (const font of FONTS) {
  const tk = new verovio.toolkit();
  tk.setOptions({ font, scale: 100, adjustPageHeight: true, pageWidth: 3000, breaks: "none", header: "none", footer: "none" });
  tk.loadData(mei);
  const svg: string = tk.renderToSVG(1);
  const res = await page.evaluate(async ({ svg, SP }) => {
    document.body.innerHTML = svg;
    const el = document.querySelector("svg") as SVGSVGElement;
    // the staff space in the rendered SVG's pixels, from the staff's five lines
    const lines = [...el.querySelectorAll("g.staff > path")].map((p) => p.getBoundingClientRect()).sort((a, b) => a.top - b.top);
    const ys = lines.map((r) => r.top + r.height / 2);
    const sp0 = (ys[4] - ys[0]) / 4, k = SP / sp0;
    const W = Math.ceil(el.getBoundingClientRect().width * k), H = Math.ceil(el.getBoundingClientRect().height * k);
    el.setAttribute("width", String(W)); el.setAttribute("height", String(H));
    const box0 = el.getBoundingClientRect();
    const lines2 = [...el.querySelectorAll("g.staff > path")].map((p) => p.getBoundingClientRect()).sort((a, b) => a.top - b.top);
    const ys2 = lines2.map((r) => r.top + r.height / 2 - box0.top);
    const acc = [...el.querySelectorAll("g.accid")].map((g) => { const r = g.getBoundingClientRect(); return { x: r.left - box0.left, y: r.top - box0.top, w: r.width, h: r.height }; });
    const notes = [...el.querySelectorAll("g.note")].map((g) => { const h = (g.querySelector("g.notehead") ?? g).getBoundingClientRect(); return { cx: h.left + h.width / 2 - box0.left, cy: h.top + h.height / 2 - box0.top }; });
    // only the accidentals are drawn (the staff lines, the notes and the rest hidden)
    const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
    style.textContent = "svg * { visibility: hidden } g.accid, g.accid * { visibility: visible }";
    el.insertBefore(style, el.firstChild);
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(el));
    await img.decode();
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const ctx = c.getContext("2d")!; ctx.fillStyle = "white"; ctx.fillRect(0, 0, W, H); ctx.drawImage(img, 0, 0, W, H);
    const data = ctx.getImageData(0, 0, W, H).data;
    const gray = (x: number, y: number) => data[(y * W + x) * 4];
    const glyphs = acc.map((a, i) => {
      const m = 2, x0 = Math.max(0, Math.floor(a.x) - m), y0 = Math.max(0, Math.floor(a.y) - m), x1 = Math.min(W - 1, Math.ceil(a.x + a.w) + m), y1 = Math.min(H - 1, Math.ceil(a.y + a.h) + m);
      const rows: string[] = [];
      for (let y = y0; y <= y1; y++) { let s = ""; for (let x = x0; x <= x1; x++) s += gray(x, y) < 128 ? "1" : "0"; rows.push(s); }
      return { x0, y0, rows, noteY: notes[i]?.cy - y0, noteX: notes[i]?.cx - x0 };
    });
    return { sp: (ys2[4] - ys2[0]) / 4, lines: ys2, glyphs };
  }, { svg, SP });
  out[font] = {};
  KINDS.forEach(([kind], i) => { out[font][kind] = { ...res.glyphs[i], sp: res.sp }; });
  console.error(`${font}: staff space ${res.sp.toFixed(2)} px, ${res.glyphs.length} accidentals`);
}
await browser.close();
writeFileSync(process.argv[2], JSON.stringify(out));
