// Renders system 6, stretch 1 as extract read it (G3 for the F#3s) with Verovio, to PNG via Chromium.
import createVerovioModule from "verovio/wasm";
import { VerovioToolkit } from "verovio/esm";
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const out = process.argv[2];
const notes = [["c",2,"s"],["a",2],["e",3],["g",3],["g",3],["e",3],["f",3],["g",3],["c",2],["a",2],["e",3],["g",3],["g",3],["e",3],["f",3],["g",3]];
let body = "";
for (let b = 0; b < 4; b++) {
  body += "<beam>" + notes.slice(4*b, 4*b+4).map(([p,o,a]) => `<note dur="16" pname="${p}" oct="${o}"${a ? ` accid="${a}"` : ""}/>`).join("") + "</beam>";
}
const mei = `<?xml version="1.0" encoding="UTF-8"?><mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><music><body><mdiv><score>
<scoreDef><staffGrp><staffDef n="1" lines="5" clef.shape="F" clef.line="4" keysig="1s" meter.count="4" meter.unit="4" meter.form="invis"/></staffGrp></scoreDef>
<section><measure n="1"><staff n="1"><layer n="1">${body}</layer></staff></measure></section></score></mdiv></body></music></mei>`;
const tk = new VerovioToolkit(await createVerovioModule());
tk.setOptions({ adjustPageHeight: true, adjustPageWidth: true, scale: 60, pageMarginLeft: 20, pageMarginRight: 20, pageMarginTop: 20, pageMarginBottom: 20 });
tk.loadData(mei);
const svg = tk.renderToSVG(1);
writeFileSync(out.replace(/\.png$/, ".svg"), svg);
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome" });
const page = await browser.newPage({ deviceScaleFactor: 2 });
await page.setContent(`<body style="margin:0;background:white">${svg}</body>`);
await (await page.$("svg")).screenshot({ path: out });
await browser.close();
