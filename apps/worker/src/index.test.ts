import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CALL_ERROR_KINDS, EXPORT_FORMAT, firstFreeName, OUTCOMES, importChunks, importHead, type ProjectExport, sha256Hex } from "@score3ly/core";
import { testHost, testPlatform } from "./testPlatform.ts";
import app from "./index.ts";
import { collectOrphans } from "./storage.ts";
import { lockOf } from "./versions.ts";
import { defaultName } from "./names.ts";
import { insertProject } from "./projects.ts";
import { beginImport } from "./projectFile.ts";
import { freeUpStorage } from "./deletion.ts";
import { LLM_TIMEOUT_MINUTES } from "./llm/timeouts.ts";
import { OUTCOME } from "./callRecords.ts";

// A call still running counts as dead in the statistics once it is older than the Worker's longest call timeout plus a
// margin (decided 2026-11-17): younger, it may still answer.
const LONGEST_TIMEOUT_MINUTES = Math.max(...Object.values(LLM_TIMEOUT_MINUTES));
const DEAD_AGO = LONGEST_TIMEOUT_MINUTES + 30; // minutes: surely dead
const ALIVE_AGO = LONGEST_TIMEOUT_MINUTES - 5; // minutes: within the timeout

// The tests run the API against Wrangler's local R2 and D1, kept in memory.
const workerDir = join(import.meta.dirname, "..");
let platform: Awaited<ReturnType<typeof testPlatform>>;
let env: Env;

before(async () => {
  platform = await testPlatform();
  env = platform.env;
});

beforeEach(async () => {
  await env.DB.exec(
    "DELETE FROM manual_saves; DELETE FROM dropped_stages; DELETE FROM output_inputs; DELETE FROM stage_inputs; DELETE FROM outputs; DELETE FROM llm_calls; DELETE FROM pipeline_entries; DELETE FROM stages; DELETE FROM import_ids; DELETE FROM projects; DELETE FROM image_fingerprints;",
  );
});

after(async () => {
  await platform.dispose();
});

// Stands in for a PDF: the API never looks inside the file.
function pdfBytes(text: string): Uint8Array<ArrayBuffer> {
  return new Uint8Array(new TextEncoder().encode(text));
}

type ProjectJson = Record<string, string>;

async function createdProject(filename: string, content = filename): Promise<ProjectJson> {
  const pdf = pdfBytes(content);
  const response = await postProject({ pdf, filename, sha256: await sha256Hex(pdf) });
  assert.equal(response.status, 201);
  return (await response.json()) as ProjectJson;
}

function rename(id: string, name: unknown) {
  return app.request(
    `/api/projects/${id}`,
    { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) },
    env,
  );
}

// A create as the browser makes it (docs/database.md): the PDF uploaded first (unless `filenameOnly`), then the project
// made as JSON. An upload's refusal is returned as it is.
async function postProject(fields: {
  pdf?: Uint8Array<ArrayBuffer>;
  filename?: string;
  sha256?: string;
  filenameOnly?: boolean;
  pageCount?: unknown;
}) {
  if (fields.pdf && !fields.filenameOnly && fields.sha256 !== undefined) {
    const put = await app.request(`/api/pdfs/${fields.sha256}`, { method: "PUT", body: fields.pdf }, env);
    if (!put.ok) return put;
  }
  const filename = fields.pdf || fields.filenameOnly ? (fields.filename ?? "score.pdf") : undefined;
  const body = { sha256: fields.sha256, filename, pageCount: "pageCount" in fields ? fields.pageCount : 1 };
  return app.request("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, env);
}

async function projectRows() {
  const { results } = await env.DB.prepare("SELECT * FROM projects ORDER BY pdf_filename").all();
  return results;
}

test("creating a project stores the PDF in R2 and a row in D1", async () => {
  const pdf = pdfBytes("first pdf");
  const sha256 = await sha256Hex(pdf);
  const started = Date.now();

  const response = await postProject({ pdf, filename: "sonata.pdf", sha256 });

  assert.equal(response.status, 201);
  const project = (await response.json()) as Record<string, string>;
  assert.equal(project.pdfSha256, sha256);
  assert.equal(project.pdfFilename, "sonata.pdf");
  assert.equal(project.name, "sonata");
  assert.ok(project.id.length > 0);
  const created = Date.parse(project.createdAt);
  assert.ok(created >= started && created <= Date.now());
  assert.equal(project.lastModifiedAt, project.createdAt);
  assert.equal(project.lastOpenedAt, project.createdAt);

  assert.deepEqual(await projectRows(), [
    {
      id: project.id,
      name: "sonata",
      pdf_sha256: sha256,
      pdf_filename: "sonata.pdf",
      created_at: project.createdAt,
      last_modified_at: project.createdAt,
      last_opened_at: project.createdAt,
      run_mode: "auto",
      version: 0,
      next_issue_number: 1,
      deleted_at: null,
      imported_at: null,
      importing: null,
      page_count: 1,
    },
  ]);

  // Its first stage, Ingest, is done, with the PDF as its output; the rest of the recipe is planned.
  const pipeline = (await (await app.request(`/api/projects/${project.id}/pipeline`, {}, env)).json()) as {
    stages: Record<string, unknown>[];
  };
  // Its LLM stages name the default model config from the start (docs/llm.md, "Which config a stage uses").
  const fake = { modelConfigId: "fake-model" };
  assert.deepEqual(
    pipeline.stages.map((s) => [s.step, s.status, s.config]),
    [
      ["ingest", "done", {}],
      ["rasterize", "planned", null],
      ["skew_analysis", "planned", null],
      ["layout", "planned", fake],
      ["analyze", "planned", fake],
      ["extract", "planned", fake],
      ["review", "planned", fake],
      ["apply_review", "planned", fake],
      ["build_mei", "planned", null],
      ["engrave", "planned", null],
    ],
  );
  assert.deepEqual(pipeline.stages[3].modelConfig, { name: "Fake model", model: "fake", deleted: false, unsupported: false });
  assert.equal(pipeline.stages[1].modelConfig, null);
  const [ingest] = pipeline.stages;
  assert.equal(ingest.step, "ingest");
  assert.equal(ingest.stepVersion, 1);
  assert.equal(ingest.status, "done");
  assert.deepEqual(ingest.config, {});
  assert.equal(ingest.startedAt, project.createdAt);
  assert.equal(ingest.finishedAt, project.createdAt);
  assert.deepEqual(
    (ingest.outputs as Record<string, unknown>[]).map((o) => [o.item, o.type, o.contentSha256]),
    [["", "pdf", sha256]],
  );

  const stored = await env.STORE.get(`pdfs/${sha256}.pdf`);
  assert.ok(stored);
  assert.deepEqual(new Uint8Array(await stored.arrayBuffer()), pdf);
});

test("a PDF that is already known gets another project", async () => {
  const pdf = pdfBytes("second pdf");
  const sha256 = await sha256Hex(pdf);

  const first = (await (await postProject({ pdf, filename: "a.pdf", sha256 })).json()) as Record<string, string>;
  const second = (await (await postProject({ pdf, filename: "b.pdf", sha256 })).json()) as Record<string, string>;

  assert.notEqual(first.id, second.id);
  const rows = await projectRows();
  assert.deepEqual(
    rows.map((row) => [row.id, row.name, row.pdf_sha256, row.pdf_filename]),
    [
      [first.id, "a", sha256, "a.pdf"],
      [second.id, "b", sha256, "b.pdf"],
    ],
  );
});

test("a hash that doesn't match the PDF creates nothing, and says so", async () => {
  const pdf = pdfBytes("third pdf");
  const wrongSha256 = await sha256Hex(pdfBytes("something else"));

  const response = await postProject({ pdf, sha256: wrongSha256 });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "The PDF arrived damaged. Try again. Details: it doesn't match its SHA-256." });
  assert.deepEqual(await projectRows(), []);
  assert.equal(await env.STORE.get(`pdfs/${wrongSha256}.pdf`), null);
});

test("a request without a PDF or with a malformed hash is rejected", async () => {
  const pdf = pdfBytes("fourth pdf");
  const sha256 = await sha256Hex(pdf);

  assert.equal((await postProject({ sha256 })).status, 400);
  assert.equal((await postProject({ pdf })).status, 400);
  assert.equal((await postProject({ pdf, sha256: sha256.toUpperCase() })).status, 400);
  assert.equal((await postProject({ sha256: "../" + sha256, filenameOnly: true })).status, 400);
  assert.deepEqual(await projectRows(), []);
});

test("content is stored under its hash, and served as it was sent", async () => {
  const bytes = pdfBytes('{"lines":[]}');
  const sha256 = await sha256Hex(bytes);
  const put = (hash: string) =>
    app.request(`/api/content/${hash}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: bytes }, env);
  assert.equal((await put(sha256)).status, 204);
  assert.equal((await put(sha256)).status, 204); // again: harmless
  const response = await app.request(`/api/content/${sha256}`, {}, env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Content-Type"), "application/json");
  assert.equal(await response.text(), '{"lines":[]}');
  assert.equal((await put("d".repeat(64))).status, 400);
  assert.equal((await app.request(`/api/content/${"e".repeat(64)}`, {}, env)).status, 404);
  assert.equal((await app.request("/api/content/nothex", {}, env)).status, 400);
});

test("deleted projects are left out everywhere, and their names are free", async () => {
  const live = await createdProject("sonata.pdf");
  await env.DB.prepare(
    "INSERT INTO projects (id, name, pdf_sha256, pdf_filename, created_at, last_modified_at, last_opened_at, deleted_at) VALUES ('gone', 'Etude', ?, 'etude.pdf', 't', 't', 'z', 't')",
  )
    .bind(live.pdfSha256)
    .run();

  const list = (await (await app.request("/api/projects", {}, env)).json()) as ProjectJson[];
  assert.deepEqual(
    list.map((p) => p.id),
    [live.id],
  );
  const lookup = (await (
    await app.request(`/api/pdfs/${live.pdfSha256}?filename=Etude.pdf`, {}, env)
  ).json()) as { projects: ProjectJson[]; newProjectName: string };
  assert.deepEqual(
    lookup.projects.map((p) => p.id),
    [live.id],
  );
  assert.equal(lookup.newProjectName, "Etude");
  assert.equal((await rename(live.id, "etude")).status, 200);
  assert.equal((await rename("gone", "Fugue")).status, 404);
  assert.equal((await app.request("/api/projects/gone/opened", { method: "POST" }, env)).status, 404);
  assert.equal((await app.request("/api/projects/gone/pipeline", {}, env)).status, 404);
});

test("the run mode can be changed, and nothing else in the same request is required", async () => {
  const project = await createdProject("sonata.pdf");
  assert.equal(project.runMode, "auto");
  const patch = (body: unknown) =>
    app.request(
      `/api/projects/${project.id}`,
      { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
      env,
    );

  const response = await patch({ runMode: "manual" });

  assert.equal(response.status, 200);
  const changed = (await response.json()) as ProjectJson;
  assert.equal(changed.runMode, "manual");
  assert.equal(changed.name, "sonata");
  assert.equal((await patch({ runMode: "sometimes" })).status, 400);
  assert.equal((await patch({})).status, 400);
});

test("a new project starts in the run mode the settings say", async () => {
  const setMode = (value: unknown) =>
    app.request(
      "/api/settings/newProjectRunMode",
      { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value }) },
      env,
    );
  assert.equal((await setMode("sometimes")).status, 400);
  assert.equal((await setMode("manual")).status, 200);
  assert.equal((await createdProject("manual.pdf")).runMode, "manual");
  await setMode("auto");
  assert.equal((await createdProject("auto.pdf")).runMode, "auto");
});

test("names only have to be unique among projects that aren't deleted", async () => {
  const insert = (id: string, name: string, deletedAt: string | null) =>
    env.DB.prepare(
      "INSERT INTO projects (id, name, pdf_sha256, pdf_filename, created_at, last_modified_at, last_opened_at, deleted_at) VALUES (?, ?, 'aa', 'a.pdf', 't', 't', 't', ?)",
    )
      .bind(id, name, deletedAt)
      .run();
  await insert("d1", "Sonata", "2026-10-12T00:00:00.000Z");
  await insert("d2", "sonata", "2026-10-12T00:00:00.000Z");
  await insert("live", "Sonata", null);
  await assert.rejects(insert("clash", "SONATA", null), /UNIQUE constraint failed: projects\.name/);
});

test("defaultName drops the .pdf suffix and surrounding spaces", () => {
  assert.equal(defaultName("Sonata.pdf"), "Sonata");
  assert.equal(defaultName(" Sonata .PDF "), "Sonata");
  assert.equal(defaultName("score.pdf.pdf"), "score.pdf");
  assert.equal(defaultName("notes.txt"), "notes.txt");
  assert.equal(defaultName(".pdf"), "Untitled");
  assert.equal(defaultName("x".repeat(300) + ".pdf"), "x".repeat(200));
});

test("a project whose default name is taken gets the next free number", async () => {
  const names = [];
  for (const [filename, content] of [
    ["Sonata.pdf", "one"],
    ["sonata.pdf", "two"],
    ["SONATA.PDF", "three"],
    ["Sonata (1).pdf", "four"],
    ["So_ata.pdf", "five"],
  ]) {
    names.push((await createdProject(filename, content)).name);
  }
  assert.deepEqual(names, ["Sonata", "sonata (1)", "SONATA (2)", "Sonata (1) (1)", "So_ata"]);
});

// D1 refuses LIKE patterns over 50 bytes, and files downloaded from IMSLP have names far longer than that.
test("a long file name gets a project, numbered when taken, and its PDF can be looked up", async () => {
  const filename = "IMSLP971706-PMLP2799-Schumann_Kinderscenen_leichte_Stu-cke_fu-r_das_Pianoforte.pdf";
  const base = "IMSLP971706-PMLP2799-Schumann_Kinderscenen_leichte_Stu-cke_fu-r_das_Pianoforte";
  const pdf = pdfBytes("long name");
  const sha256 = await sha256Hex(pdf);
  // Another project: SQLite checks a LIKE pattern only when it compares a row with it.
  await createdProject("Sonata.pdf");

  const first = await postProject({ pdf, filename, sha256 });
  assert.equal(first.status, 201);
  assert.equal(((await first.json()) as ProjectJson).name, base);

  const lookup = await app.request(`/api/pdfs/${sha256}?filename=${encodeURIComponent(filename)}`, {}, env);
  assert.equal(lookup.status, 200);
  assert.equal(((await lookup.json()) as { newProjectName: string }).newProjectName, `${base} (1)`);

  const second = await postProject({ pdf, filename, sha256 });
  assert.equal(second.status, 201);
  assert.equal(((await second.json()) as ProjectJson).name, `${base} (1)`);
});

// The limit counts the name without one number at its end (decided 2026-11-17): a 200-character file name opened twice
// gives "… (1)", which renaming must accept as every other name.
test("a 200-character name is numbered when taken, and the numbered name can be given again by renaming", async () => {
  const base = "x".repeat(200);
  const pdf = pdfBytes("a long name");
  const sha256 = await sha256Hex(pdf);
  assert.equal(((await (await postProject({ pdf, filename: `${base}.pdf`, sha256 })).json()) as ProjectJson).name, base);
  const second = (await (await postProject({ pdf, filename: `${base}.pdf`, sha256 })).json()) as ProjectJson;
  assert.equal(second.name, `${base} (1)`);
  assert.equal((await rename(second.id, `${base} (2)`)).status, 200);
  assert.equal((await rename(second.id, `${base} (999)`)).status, 200);
  assert.equal((await rename(second.id, `${base} (1000)`)).status, 400);
  assert.equal((await rename(second.id, `${base}x`)).status, 400);
  assert.equal((await rename(second.id, `${base} (1) (1)`)).status, 400);
});

test("renaming changes the name and the modification time, not the opening time", async () => {
  const project = await createdProject("sonata.pdf");

  const response = await rename(project.id, "  Sonata, Claude run  ");

  assert.equal(response.status, 200);
  const renamed = (await response.json()) as ProjectJson;
  assert.equal(renamed.name, "Sonata, Claude run");
  assert.ok(renamed.lastModifiedAt >= project.lastModifiedAt);
  assert.equal(renamed.lastOpenedAt, project.lastOpenedAt);
  assert.equal(renamed.createdAt, project.createdAt);
});

test("renaming to a name another project has is refused, ignoring case", async () => {
  await createdProject("sonata.pdf", "one");
  const other = await createdProject("etude.pdf", "two");

  assert.equal((await rename(other.id, "SONATA")).status, 409);
  assert.equal((await rename(other.id, "ETUDE")).status, 200);
  // Ordered by file name.
  assert.deepEqual(
    (await projectRows()).map((row) => row.name),
    ["ETUDE", "sonata"],
  );
});

test("renaming checks the name and the project", async () => {
  const project = await createdProject("sonata.pdf");

  assert.equal((await rename(project.id, "   ")).status, 400);
  assert.equal((await rename(project.id, 42)).status, 400);
  assert.equal((await rename(project.id, "x".repeat(201))).status, 400);
  assert.equal((await rename("no-such-id", "Etude")).status, 404);
});

test("opening a project changes only its opening time", async () => {
  const project = await createdProject("sonata.pdf");
  await new Promise((resolve) => setTimeout(resolve, 5));

  const response = await app.request(`/api/projects/${project.id}/opened`, { method: "POST" }, env);

  assert.equal(response.status, 204);
  const [row] = await projectRows();
  assert.ok((row.last_opened_at as string) > project.lastOpenedAt);
  assert.equal(row.last_modified_at, project.lastModifiedAt);
  assert.equal((await app.request("/api/projects/no-such-id/opened", { method: "POST" }, env)).status, 404);
});

test("the project list is sorted by last opened, most recent first", async () => {
  const first = await createdProject("first.pdf");
  const second = await createdProject("second.pdf");
  await new Promise((resolve) => setTimeout(resolve, 5));
  await app.request(`/api/projects/${first.id}/opened`, { method: "POST" }, env);

  const response = await app.request("/api/projects", {}, env);

  assert.equal(response.status, 200);
  const projects = (await response.json()) as ProjectJson[];
  assert.deepEqual(
    projects.map((p) => p.name),
    ["first", "second"],
  );
  assert.equal(projects[1].id, second.id);
});

test("looking up a PDF lists its projects and the name a new one would get", async () => {
  const pdf = pdfBytes("known pdf");
  const sha256 = await sha256Hex(pdf);
  const first = (await (await postProject({ pdf, filename: "Sonata.pdf", sha256 })).json()) as ProjectJson;
  const second = (await (await postProject({ pdf, filename: "Sonata.pdf", sha256 })).json()) as ProjectJson;
  await createdProject("other.pdf");
  await new Promise((resolve) => setTimeout(resolve, 5));
  await app.request(`/api/projects/${first.id}/opened`, { method: "POST" }, env);

  const response = await app.request(`/api/pdfs/${sha256}?filename=${encodeURIComponent("sonata.pdf")}`, {}, env);

  assert.equal(response.status, 200);
  const body = (await response.json()) as { projects: ProjectJson[]; newProjectName: string };
  assert.deepEqual(
    body.projects.map((p) => p.id),
    [first.id, second.id],
  );
  assert.equal(body.newProjectName, "sonata (2)");
});

// One name loop for a create and an import (the code review's E14): `insertProject` numbers from the names taken, and
// looks again when another project takes the name between its look and its insert.
test("a create and an import number names the same way, and a name taken meanwhile is numbered again", async () => {
  const { project } = await projectWithACall("Sonata.pdf");
  const data = await exportOf(project.id);
  data.project.name = "sonata";
  const imported = await importOf(data);
  assert.equal(imported.status, 201);
  assert.equal(((await imported.json()) as { name: string }).name, "sonata (1)");
  assert.equal((await createdProject("SONATA.pdf", "another")).name, "SONATA (2)");
  // The lookup gives an imported project's name from its 'name' (no ".pdf" added by the browser).
  const lookup = await app.request(`/api/pdfs/${project.pdfSha256}?name=${encodeURIComponent(" Sonata ")}`, {}, env);
  assert.equal(((await lookup.json()) as { newProjectName: string }).newProjectName, "Sonata (3)");
  assert.equal((await app.request(`/api/pdfs/${project.pdfSha256}?name=a&filename=a.pdf`, {}, env)).status, 400);

  // Another project takes "Etude" between the look and the insert: the batch fails and the next look gives "Etude (1)".
  let looks = 0;
  const racing = {
    prepare: (query: string) => env.DB.prepare(query),
    batch: async (statements: D1PreparedStatement[]) => {
      if (looks++ === 0) await env.DB.prepare("INSERT INTO projects (id, name, pdf_sha256, pdf_filename, run_mode, created_at, last_modified_at, last_opened_at) VALUES ('other', 'Etude', ?, 'x.pdf', 'auto', 'now', 'now', 'now')").bind(project.pdfSha256).run();
      return env.DB.batch(statements);
    },
  } as unknown as D1Database;
  const name = await insertProject(racing, "Etude", (name) => [
    env.DB.prepare("INSERT INTO projects (id, name, pdf_sha256, pdf_filename, run_mode, created_at, last_modified_at, last_opened_at) VALUES ('mine', ?, ?, 'x.pdf', 'auto', 'now', 'now', 'now')").bind(name, project.pdfSha256),
  ]);
  assert.equal(name, "Etude (1)");
  assert.equal(looks, 2);
  assert.equal(await count("SELECT COUNT(*) AS n FROM projects WHERE name LIKE 'Etude%'"), 2);
});

test("looking up an unknown PDF finds no projects", async () => {
  const sha256 = await sha256Hex(pdfBytes("unknown pdf"));

  const response = await app.request(`/api/pdfs/${sha256}?filename=Etude.pdf`, {}, env);

  assert.deepEqual(await response.json(), { projects: [], newProjectName: "Etude" });
  assert.equal((await app.request(`/api/pdfs/${sha256}`, {}, env)).status, 400);
  assert.equal((await app.request("/api/pdfs/abc?filename=x.pdf", {}, env)).status, 400);
});

test("a project on a stored PDF can be created without uploading it again", async () => {
  const pdf = pdfBytes("stored pdf");
  const sha256 = await sha256Hex(pdf);
  await postProject({ pdf, filename: "Sonata.pdf", sha256 });

  const response = await postProject({ sha256, filename: "Sonata.pdf", filenameOnly: true });

  assert.equal(response.status, 201);
  const project = (await response.json()) as ProjectJson;
  assert.equal(project.name, "Sonata (1)");
  assert.equal(project.pdfFilename, "Sonata.pdf");
});

test("a project without the file is refused if the PDF isn't stored", async () => {
  const sha256 = await sha256Hex(pdfBytes("never uploaded"));

  const response = await postProject({ sha256, filename: "Sonata.pdf", filenameOnly: true });

  // With the code the browser reacts to: it uploads the PDF and tries again (E12).
  assert.equal(response.status, 409);
  assert.equal((await json<{ code: string }>(response)).code, "missing");
  assert.deepEqual(await projectRows(), []);
});

// The PDF's page count, counted by the browser at pick time (the code review's dec. 20): kept with the project,
// exported and imported with it; null where the browser couldn't count.
test("a project keeps its PDF's page count, which an export and an import carry", async () => {
  const pdf = pdfBytes("counted pdf");
  const sha256 = await sha256Hex(pdf);
  const created = await json<ProjectJson & { pageCount: number }>(await postProject({ pdf, filename: "Counted.pdf", sha256, pageCount: 7 }));
  assert.equal(created.pageCount, 7);
  assert.equal((await json<{ id: string; pageCount: number }[]>(await app.request("/api/projects", {}, env))).find((p) => p.id === created.id)?.pageCount, 7);
  const data = await exportOf(created.id);
  assert.equal(data.project.page_count, 7);
  await deleteProject(created.id);
  const imported = await json<{ id: string }>(await importOf(data));
  assert.equal(await count("SELECT page_count AS n FROM projects WHERE id = ?", imported.id), 7);
  assert.equal((await json<ProjectJson & { pageCount: null }>(await postProject({ pdf, filename: "Unknown.pdf", sha256, pageCount: null }))).pageCount, null);
  for (const pageCount of [0, -1, 1.5, "3", undefined]) assert.equal((await postProject({ pdf, filename: "Bad.pdf", sha256, pageCount })).status, 400, String(pageCount));
});

test("a stored PDF can be downloaded by its hash", async () => {
  const pdf = pdfBytes("downloadable pdf");
  const sha256 = await sha256Hex(pdf);
  await postProject({ pdf, filename: "Sonata.pdf", sha256 });

  const response = await app.request(`/api/pdfs/${sha256}/file`, {}, env);

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Content-Type"), "application/pdf");
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), pdf);
  const unknown = await sha256Hex(pdfBytes("never stored"));
  assert.equal((await app.request(`/api/pdfs/${unknown}/file`, {}, env)).status, 404);
  assert.equal((await app.request("/api/pdfs/abc/file", {}, env)).status, 400);
});

// Running stages: what the browser reports while it runs one.

type StageJson = Record<string, unknown> & { id: string; outputs: Record<string, unknown>[] };

async function pipelineOf(projectId: string): Promise<StageJson[]> {
  const response = await app.request(`/api/projects/${projectId}/pipeline`, {}, env);
  return ((await response.json()) as { stages: StageJson[] }).stages;
}

// The run id each stage's last start answered (docs/database.md, "An interrupted run"): `call` sends it with the run's
// requests (outputs, heartbeat, finish, release) unless the body names one, as the browser's stage runner does.
const runIds = new Map<string, string>();
const RUN_ACTIONS = ["outputs", "heartbeat", "finish", "release"];

async function call(projectId: string, stageId: string, action: string, body?: unknown, method = "POST") {
  const runId = runIds.get(stageId);
  const sent =
    RUN_ACTIONS.includes(action) && runId !== undefined && !(typeof body === "object" && body !== null && "runId" in body)
      ? { ...((body as object | undefined) ?? {}), runId }
      : body;
  const response = await app.request(
    `/api/projects/${projectId}/stages/${stageId}/${action}`,
    {
      method,
      headers: { "Content-Type": "application/json" },
      body: sent === undefined ? undefined : JSON.stringify(sent),
    },
    env,
  );
  if (action === "start" && response.ok) {
    const answer = (await response.clone().json()) as { reused: boolean; runId?: string };
    if (!answer.reused && answer.runId) runIds.set(stageId, answer.runId);
  }
  return response;
}

const KEY = "c".repeat(64);
const RECIPE_KEY = (n: number) => String(n).repeat(64).slice(0, 64);

async function startRasterize(projectId: string, stageKey = KEY) {
  const [ingest, rasterize] = await pipelineOf(projectId);
  const response = await call(projectId, rasterize.id, "start", {
    stepVersion: 1,
    config: { pages: "1-2", dpi: 300 },
    stageKey,
    pageCount: 2,
    inputIds: [ingest.outputs[0].id],
  });
  return { response, ingest, rasterize };
}

test("an LLM stage names its model config from its creation: the default then, kept through changes, a copy, a stop", async () => {
  await env.DB.prepare(
    "INSERT OR IGNORE INTO model_configs (id, name, provider, model_id, secrets_json, pricing_kind, created_at) VALUES ('opus-new', 'Opus for new stages', 'anthropic', 'claude-opus-5-5', '{\"apiKey\":\"K\"}', 'list', '2026-10-01')",
  ).run();
  const before = await createdProject("before.pdf");
  await app.request("/api/settings/defaultModelConfigId", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value: "opus-new" }) }, env);
  const modelOf = async (projectId: string) => (await pipelineOf(projectId)).map((s) => (s.config as { modelConfigId?: string } | null)?.modelConfigId ?? null);
  // A new default changes nothing in stages that exist; a new project's stages get it.
  assert.deepEqual(await modelOf(before.id), [null, null, null, "fake-model", "fake-model", "fake-model", "fake-model", "fake-model", null, null]);
  const after = await createdProject("after.pdf");
  assert.deepEqual(await modelOf(after.id), [null, null, null, "opus-new", "opus-new", "opus-new", "opus-new", "opus-new", null, null]);
  assert.equal(((await pipelineOf(after.id))[3].modelConfig as { name: string }).name, "Opus for new stages");

  // A config set without a model config gets the default now; one naming a config that doesn't exist is refused.
  let layout = (await pipelineOf(before.id))[3];
  assert.equal((await call(before.id, layout.id, "config", { config: { modelConfigId: "missing" } }, "PUT")).status, 400);
  assert.equal((await call(before.id, layout.id, "config", { config: null }, "PUT")).status, 200);
  assert.deepEqual(await modelOf(before.id), [null, null, null, "opus-new", "fake-model", "fake-model", "fake-model", "fake-model", null, null]);
  assert.equal((await call(before.id, layout.id, "config", { config: { modelConfigId: "fake-model" } }, "PUT")).status, 200);

  // A stage that ran, replaced by a change before it: the planned copy keeps its model config, not the default.
  await startRasterize(before.id);
  const rasterize = (await pipelineOf(before.id))[1];
  layout = (await pipelineOf(before.id))[3];
  const started = await call(before.id, layout.id, "start", { stepVersion: 1, config: { modelConfigId: "fake-model" }, modelConfigId: "fake-model", stageKey: "d".repeat(64), pageCount: 2, inputIds: [] });
  assert.equal(started.status, 200);
  // Stopped, its replacement keeps it too.
  assert.equal((await call(before.id, layout.id, "stop")).status, 200);
  assert.deepEqual((await modelOf(before.id))[3], "fake-model");
  assert.equal((await call(before.id, rasterize.id, "stop")).status, 200);
  assert.deepEqual(await modelOf(before.id), [null, null, null, "fake-model", "fake-model", "fake-model", "fake-model", "fake-model", null, null]);
  assert.deepEqual(((await pipelineOf(before.id))[3].modelConfig as { name: string }).name, "Fake model");

  // The default as the other tests expect it.
  await app.request("/api/settings/defaultModelConfigId", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value: "fake-model" }) }, env);
});

test("a model config applied to the remaining stages: only the LLM stages after, only their model config", async () => {
  await env.DB.prepare(
    "INSERT OR IGNORE INTO model_configs (id, name, provider, model_string, family, pricing_kind, created_at) VALUES ('other-model', 'Other model', 'fake', 'other-model', 'fake', 'free', '2026-10-01')",
  ).run();
  const project = await createdProject("apply.pdf");
  const at = async (i: number) => (await pipelineOf(project.id))[i];
  const configs = async () => (await pipelineOf(project.id)).map((s) => s.config);
  // Analyze has a setting of its own, which applying the model config leaves alone.
  assert.equal((await call(project.id, (await at(4)).id, "config", { config: { modelConfigId: "fake-model", keep: 1 } }, "PUT")).status, 200);

  // Without the checkbox, only the stage itself.
  assert.equal((await call(project.id, (await at(3)).id, "config", { config: { modelConfigId: "other-model" } }, "PUT")).status, 200);
  assert.deepEqual((await configs()).slice(3, 8), [
    { modelConfigId: "other-model" },
    { modelConfigId: "fake-model", keep: 1 },
    { modelConfigId: "fake-model" },
    { modelConfigId: "fake-model" },
    { modelConfigId: "fake-model" },
  ]);
  // With it, planned stages after it in place; not the stages before it, nor those without a model config.
  assert.equal((await call(project.id, (await at(4)).id, "config", { config: { modelConfigId: "fake-model", keep: 1 }, applyModelConfigToLater: "yes" }, "PUT")).status, 400);
  assert.equal((await call(project.id, (await at(4)).id, "config", { config: { modelConfigId: "other-model", keep: 1 }, applyModelConfigToLater: true }, "PUT")).status, 200);
  assert.deepEqual(await configs(), [
    {},
    null,
    null,
    { modelConfigId: "other-model" },
    { modelConfigId: "other-model", keep: 1 },
    { modelConfigId: "other-model" },
    { modelConfigId: "other-model" },
    { modelConfigId: "other-model" },
    null,
    null,
  ]);
  assert.deepEqual((await at(6)).modelConfig, { name: "Other model", model: "other-model", deleted: false, unsupported: false });

  // A stage that ran is replaced by a copy with the new model config, its other settings kept.
  const extract = await at(5);
  assert.equal((await call(project.id, extract.id, "start", { stepVersion: 1, config: { modelConfigId: "other-model", keep: 2 }, modelConfigId: "other-model", stageKey: "f".repeat(64), pageCount: 1, inputIds: [] })).status, 200);
  assert.equal((await call(project.id, extract.id, "finish", { status: "done" })).status, 204);
  assert.equal((await call(project.id, (await at(3)).id, "config", { config: { modelConfigId: "fake-model" }, applyModelConfigToLater: true }, "PUT")).status, 200);
  const after = await pipelineOf(project.id);
  assert.notEqual(after[5].id, extract.id);
  assert.equal(after[5].status, "planned");
  assert.deepEqual(after.slice(3, 8).map((s) => s.config), [
    { modelConfigId: "fake-model" },
    { modelConfigId: "fake-model", keep: 1 },
    { modelConfigId: "fake-model", keep: 2 },
    { modelConfigId: "fake-model" },
    { modelConfigId: "fake-model" },
  ]);

  // A deleted config can't be picked anew.
  await env.DB.prepare("UPDATE model_configs SET deleted_at = '2026-10-02' WHERE id = 'other-model'").run();
  assert.equal((await call(project.id, (await at(3)).id, "config", { config: { modelConfigId: "other-model" } }, "PUT")).status, 400);
});

test("an item's timing is kept with its output: its duration, its answers and images, and how many came from the caches", async () => {
  const project = await createdProject("timing.pdf");
  const { rasterize } = await startRasterize(project.id);
  const timing = { durationMs: 1234, calls: 0, callsCached: 0, images: 2, imagesCached: 1 };
  assert.equal((await call(project.id, rasterize.id, "outputs", { outputs: [{ item: "p1", type: "page_image", recipeKey: RECIPE_KEY(1), timing }] })).status, 200);
  assert.equal((await call(project.id, rasterize.id, "outputs", { outputs: [{ item: "p2", type: "page_image", recipeKey: RECIPE_KEY(2) }] })).status, 200);
  for (const bad of [{ ...timing, durationMs: -1 }, { ...timing, imagesCached: 3 }, { ...timing, calls: 1.5 }, { durationMs: 5 }]) {
    assert.equal((await call(project.id, rasterize.id, "outputs", { outputs: [{ item: "p3", type: "page_image", recipeKey: RECIPE_KEY(3), timing: bad }] })).status, 400);
  }
  const { results } = await env.DB.prepare("SELECT item, duration_ms, calls, calls_cached, images, images_cached FROM outputs WHERE stage_id = ? ORDER BY item")
    .bind(rasterize.id)
    .all();
  assert.deepEqual(results, [
    { item: "p1", duration_ms: 1234, calls: 0, calls_cached: 0, images: 2, images_cached: 1 },
    { item: "p2", duration_ms: null, calls: null, calls_cached: null, images: null, images_cached: null },
  ]);
});

test("a stage runs: started, outputs recorded as they are done, finished", async () => {
  const project = await createdProject("sonata.pdf");
  const { response, ingest, rasterize } = await startRasterize(project.id);
  assert.equal(response.status, 200);
  const answer = (await response.json()) as { reused: boolean; stageId: string; runId: string };
  assert.deepEqual({ ...answer, runId: typeof answer.runId }, { reused: false, stageId: rasterize.id, runId: "string", keptOutputs: true });

  let [, running] = await pipelineOf(project.id);
  assert.equal(running.status, "running");
  assert.equal(running.pageCount, 2);
  assert.deepEqual(running.config, { pages: "1-2", dpi: 300 });
  assert.ok(running.heartbeatAt);

  for (const n of [1, 2]) {
    const recorded = await call(project.id, rasterize.id, "outputs", {
      outputs: [
        { item: `p${n}`, type: "page_image", recipeKey: RECIPE_KEY(n), recipe: { page: n }, inputIds: [ingest.outputs[0].id] },
      ],
    });
    assert.equal(recorded.status, 200);
  }
  // The same item again (e.g. after a retry) is left as it is.
  await call(project.id, rasterize.id, "outputs", {
    outputs: [{ item: "p1", type: "page_image", recipeKey: RECIPE_KEY(3) }],
  });
  assert.equal((await call(project.id, rasterize.id, "heartbeat")).status, 204);
  assert.equal((await call(project.id, rasterize.id, "finish", { status: "done", note: "2 pages" })).status, 204);

  [, running] = await pipelineOf(project.id);
  assert.equal(running.status, "done");
  assert.equal(running.note, "2 pages");
  assert.deepEqual(
    running.outputs.map((o) => [o.item, o.type, o.recipeKey, o.recipe]),
    [
      ["p1", "page_image", RECIPE_KEY(1), { page: 1 }],
      ["p2", "page_image", RECIPE_KEY(2), { page: 2 }],
    ],
  );
  const { results: links } = await env.DB.prepare("SELECT COUNT(*) AS n FROM output_inputs").all<{ n: number }>();
  assert.equal(links[0].n, 2);
  // A finished stage can't start again, nor take outputs.
  assert.equal((await call(project.id, rasterize.id, "start", { stepVersion: 1, config: {}, stageKey: KEY, pageCount: 1, inputIds: [] })).status, 409);
  assert.equal((await call(project.id, rasterize.id, "outputs", { outputs: [] })).status, 409);
});

test("a stage whose key matches a finished one is reused, and the planned stage disappears", async () => {
  const first = await createdProject("sonata.pdf");
  const { rasterize: done } = await startRasterize(first.id);
  await call(first.id, done.id, "finish", { status: "done" });
  const second = await createdProject("sonata.pdf");

  const { response, rasterize: planned } = await startRasterize(second.id);

  assert.deepEqual(await response.json(), { reused: true, stageId: done.id });
  const [, reused] = await pipelineOf(second.id);
  assert.equal(reused.id, done.id);
  assert.equal(await env.DB.prepare("SELECT id FROM stages WHERE id = ?").bind(planned.id).first(), null);
});

test("a failed stage can run again; a running one only once its heartbeat is stale", async () => {
  const project = await createdProject("sonata.pdf");
  const { rasterize } = await startRasterize(project.id);
  assert.equal((await startRasterize(project.id)).response.status, 409);
  // The Worker says whether a running stage was interrupted, on its own clock (the browser's may be off).
  assert.equal((await pipelineOf(project.id))[1].interrupted, false);
  assert.equal((await call(project.id, rasterize.id, "finish", { status: "failed", error: "Out of memory" })).status, 204);
  assert.equal((await pipelineOf(project.id))[1].error, "Out of memory");
  assert.equal((await startRasterize(project.id)).response.status, 200);
  await env.DB.prepare("UPDATE stages SET heartbeat_at = '2026-01-01T00:00:00.000Z' WHERE id = ?").bind(rasterize.id).run();
  assert.deepEqual(
    (await pipelineOf(project.id)).map((s) => s.interrupted),
    [false, true, false, false, false, false, false, false, false, false],
  );
  assert.equal((await startRasterize(project.id)).response.status, 200);
  assert.equal((await call(project.id, rasterize.id, "finish", { status: "failed" })).status, 400);
});

// A run's identity (docs/database.md, "An interrupted run"; found 2026-11-17, the code review, A11): a stage started
// twice at once runs once, and the requests of a run that is over are refused.
test("two starts of a stage at once: one runs, the other is refused", async () => {
  const project = await createdProject("sonata.pdf");
  const [, rasterize] = await pipelineOf(project.id);
  const start = () => call(project.id, rasterize.id, "start", { stepVersion: 1, config: {}, stageKey: KEY, pageCount: 2, inputIds: [] });
  const statuses = (await Promise.all([start(), start(), start()])).map((r) => r.status).sort();
  assert.deepEqual(statuses, [200, 409, 409]);
});

test("a run that is over can't write: a stale run's outputs, heartbeat and end are refused once the stage started again", async () => {
  const project = await createdProject("sonata.pdf");
  const { rasterize, response } = await startRasterize(project.id);
  const first = ((await response.json()) as { runId: string }).runId;
  await env.DB.prepare("UPDATE stages SET heartbeat_at = '2026-01-01T00:00:00.000Z' WHERE id = ?").bind(rasterize.id).run();
  const second = ((await (await startRasterize(project.id)).response.json()) as { runId: string }).runId;
  assert.notEqual(first, second);
  const output = (n: number) => ({ outputs: [{ item: `p${n}`, type: "page_image", recipeKey: RECIPE_KEY(n) }] });

  assert.equal((await call(project.id, rasterize.id, "outputs", { ...output(1), runId: first })).status, 409);
  assert.equal((await call(project.id, rasterize.id, "heartbeat", { runId: first })).status, 409);
  assert.equal((await call(project.id, rasterize.id, "finish", { status: "done", runId: first })).status, 409);
  // Nor without a run id.
  assert.equal((await call(project.id, rasterize.id, "outputs", { ...output(1), runId: undefined })).status, 400);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM outputs WHERE stage_id = ?").bind(rasterize.id).first<{ n: number }>())?.n, 0);

  assert.equal((await call(project.id, rasterize.id, "outputs", { ...output(2), runId: second })).status, 200);
  assert.equal((await call(project.id, rasterize.id, "heartbeat", { runId: second })).status, 204);
  assert.equal((await call(project.id, rasterize.id, "finish", { status: "done", runId: second })).status, 204);
  assert.equal((await pipelineOf(project.id))[1].status, "done");
});

test("a run given up on leaving is released: failed, interrupted, its outputs kept, and it can start again at once", async () => {
  const project = await createdProject("sonata.pdf");
  const { rasterize } = await startRasterize(project.id);
  await call(project.id, rasterize.id, "outputs", { outputs: [{ item: "p1", type: "page_image", recipeKey: RECIPE_KEY(1) }] });
  assert.equal((await call(project.id, rasterize.id, "release", { runId: "another run" })).status, 409);
  assert.equal((await call(project.id, rasterize.id, "release")).status, 204);
  const [, released] = await pipelineOf(project.id);
  assert.equal(released.status, "failed");
  assert.equal(released.error, "Interrupted: the project was left while this stage ran.");
  // Interrupted, as a run whose heartbeat stopped is: in the pipeline and in the list.
  assert.equal(released.interrupted, true);
  const listed = (await (await app.request("/api/projects", {}, env)).json()) as { id: string; current: { interrupted: boolean } }[];
  assert.equal(listed.find((p) => p.id === project.id)?.current.interrupted, true);
  assert.deepEqual(released.outputs.map((o) => o.item), ["p1"]);
  assert.equal((await call(project.id, rasterize.id, "release")).status, 409); // not running any more
  assert.equal((await startRasterize(project.id)).response.status, 200);
});

// Decided 2026-11-17 (dec. 41; the code review, A16): a stage's run time is its runs' summed time, not the time from its
// first start to its end (a stage failed yesterday and retried today showed a day).
test("a stage's run time is the sum of its runs, an interrupted one counted up to its last heartbeat", async () => {
  const project = await createdProject("sonata.pdf");
  const { rasterize } = await startRasterize(project.id);
  const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
  const runMs = async () => (await pipelineOf(project.id))[1].runMs as number;
  assert.equal(await runMs(), null);
  await env.DB.prepare("UPDATE stages SET started_at = ?, run_started_at = ? WHERE id = ?").bind(ago(86_400_000), ago(10_000), rasterize.id).run();
  await call(project.id, rasterize.id, "finish", { status: "failed", error: "Out of memory" });
  // (The Worker's clock moves in steps: the times are near, not exact.)
  const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1_500, `${actual} isn't near ${expected}`);
  const first = await runMs();
  near(first, 10_000);

  // Interrupted: its heartbeat stopped 30 s after it started.
  await startRasterize(project.id);
  await env.DB.prepare("UPDATE stages SET run_started_at = '2026-01-01T00:00:00.000Z', heartbeat_at = '2026-01-01T00:00:30.000Z' WHERE id = ?").bind(rasterize.id).run();
  await startRasterize(project.id);
  assert.equal(await runMs(), first + 30_000);
  await env.DB.prepare("UPDATE stages SET run_started_at = ? WHERE id = ?").bind(ago(5_000), rasterize.id).run();
  await call(project.id, rasterize.id, "finish", { status: "done" });
  near(await runMs(), first + 35_000);

  // Released: counted to its end. A manual stage has none.
  const other = await createdProject("etude.pdf");
  const { rasterize: left } = await startRasterize(other.id, RECIPE_KEY(7));
  await env.DB.prepare("UPDATE stages SET run_started_at = ? WHERE id = ?").bind(ago(3_000), left.id).run();
  await call(other.id, left.id, "release");
  near((await pipelineOf(other.id))[1].runMs as number, 3_000);
});

// Decided 2026-11-17 (the code review, 06 #8): an error before a stage's run could start is the stage's failure.
test("a stage that failed before its run could start is recorded failed, with the error; one that runs or is done can't", async () => {
  const project = await createdProject("sonata.pdf");
  const [, rasterize] = await pipelineOf(project.id);
  assert.equal((await call(project.id, rasterize.id, "fail", {})).status, 400);
  assert.equal((await call(project.id, rasterize.id, "fail", { error: "Loading the PDF failed: network error" })).status, 204);
  let [, failed] = await pipelineOf(project.id);
  assert.deepEqual([failed.status, failed.error, failed.interrupted], ["failed", "Loading the PDF failed: network error", false]);
  assert.equal((await call(project.id, rasterize.id, "fail", { error: "Again" })).status, 204); // a failed one again
  await startRasterize(project.id);
  assert.equal((await call(project.id, rasterize.id, "fail", { error: "While it runs" })).status, 409);
  await call(project.id, rasterize.id, "finish", { status: "done" });
  assert.equal((await call(project.id, rasterize.id, "fail", { error: "Once done" })).status, 409);
  [, failed] = await pipelineOf(project.id);
  assert.equal(failed.status, "done");
});

// Found 2026-11-17 (the code review, 06 #9): a failed stage retried after an update of the app (another step version or
// prompt, so another stage key) kept the old run's items under the new key, for a later run with that key to reuse.
test("a failed run's outputs are kept for a retry under the same key, and dropped under another", async () => {
  const project = await createdProject("sonata.pdf");
  const { rasterize, ingest } = await startRasterize(project.id);
  const output = { outputs: [{ item: "p1", type: "page_image", recipeKey: RECIPE_KEY(1), inputIds: [ingest.outputs[0].id] }] };
  await call(project.id, rasterize.id, "outputs", output);
  await call(project.id, rasterize.id, "finish", { status: "failed", error: "Out of memory" });

  const same = await startRasterize(project.id);
  assert.equal(((await same.response.json()) as { keptOutputs: boolean }).keptOutputs, true);
  assert.deepEqual((await pipelineOf(project.id))[1].outputs.map((o) => o.item), ["p1"]);
  await call(project.id, rasterize.id, "finish", { status: "failed", error: "Out of memory" });

  const other = await startRasterize(project.id, RECIPE_KEY(8));
  assert.equal(((await other.response.json()) as { keptOutputs: boolean }).keptOutputs, false);
  assert.deepEqual((await pipelineOf(project.id))[1].outputs, []);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM output_inputs").first<{ n: number }>())?.n, 0);
  // What it reads is recorded anew.
  assert.deepEqual(
    (await env.DB.prepare("SELECT output_id FROM stage_inputs WHERE stage_id = ?").bind(rasterize.id).all<{ output_id: string }>()).results.map((r) => r.output_id),
    [ingest.outputs[0].id],
  );
});

test("a planned stage's config is set in place; a finished stage's config replaces it with a planned one", async () => {
  const project = await createdProject("sonata.pdf");
  const [, planned] = await pipelineOf(project.id);
  assert.equal((await call(project.id, planned.id, "config", { config: { pages: "3" } }, "PUT")).status, 200);
  let [, stage] = await pipelineOf(project.id);
  assert.equal(stage.id, planned.id);
  assert.deepEqual(stage.config, { pages: "3" });

  await startRasterize(project.id);
  await call(project.id, planned.id, "finish", { status: "done" });
  const response = await call(project.id, planned.id, "config", { config: { pages: "4" } }, "PUT");
  assert.equal(response.status, 200);
  [, stage] = await pipelineOf(project.id);
  assert.notEqual(stage.id, planned.id);
  assert.equal(stage.status, "planned");
  assert.deepEqual(stage.config, { pages: "4" });
  // The replaced stage stays, for its key to be found.
  assert.equal((await env.DB.prepare("SELECT status FROM stages WHERE id = ?").bind(planned.id).first())?.status, "done");
  const [ingest] = await pipelineOf(project.id);
  assert.equal((await call(project.id, ingest.id, "config", { config: {} }, "PUT")).status, 409);
});

test("stopping a stage throws its outputs away and puts a planned one with the same config in its place", async () => {
  const project = await createdProject("sonata.pdf");
  const { rasterize } = await startRasterize(project.id);
  await call(project.id, rasterize.id, "outputs", { outputs: [{ item: "p1", type: "page_image", recipeKey: RECIPE_KEY(1) }] });

  const response = await call(project.id, rasterize.id, "stop");

  assert.equal(response.status, 200);
  const [, stage] = await pipelineOf(project.id);
  assert.notEqual(stage.id, rasterize.id);
  assert.equal(stage.status, "planned");
  assert.deepEqual(stage.config, { pages: "1-2", dpi: 300 });
  assert.equal((await env.DB.prepare("SELECT status FROM stages WHERE id = ?").bind(rasterize.id).first())?.status, "stopped");
  assert.equal(await env.DB.prepare("SELECT id FROM outputs WHERE stage_id = ?").bind(rasterize.id).first(), null);
});

test("stage requests check the project, the stage and the body", async () => {
  const project = await createdProject("sonata.pdf");
  const other = await createdProject("etude.pdf");
  const [, rasterize] = await pipelineOf(project.id);
  assert.equal((await call(other.id, rasterize.id, "heartbeat")).status, 404);
  assert.equal((await call(project.id, rasterize.id, "heartbeat")).status, 409);
  assert.equal((await call(project.id, rasterize.id, "start", { stepVersion: 1 })).status, 400);
  assert.equal((await call(project.id, rasterize.id, "config", { pages: "1" }, "PUT")).status, 400);
});

// Manual stages: added after a done stage, worked on while WIP, finished, edited and dropped.

const LINES = (n: number) => String.fromCharCode(96 + n).repeat(64); // 'aaa…', 'bbb…'

// A project whose rasterize and skew_analysis are done, with one skew output per page.
async function analyzedProject(filename: string) {
  const project = await createdProject(filename);
  const { rasterize } = await startRasterize(project.id, RECIPE_KEY(7));
  await call(project.id, rasterize.id, "outputs", {
    outputs: [1, 2].map((n) => ({ item: `p${n}`, type: "page_image", recipeKey: RECIPE_KEY(n) })),
  });
  await call(project.id, rasterize.id, "finish", { status: "done" });
  const skew = (await pipelineOf(project.id))[2];
  await call(project.id, skew.id, "start", {
    stepVersion: 1,
    config: { maxAngle: 5 },
    stageKey: RECIPE_KEY(8),
    pageCount: 2,
    inputIds: [],
  });
  await call(project.id, skew.id, "outputs", {
    outputs: [1, 2].map((n) => ({ item: `p${n}`, type: "skew", contentSha256: LINES(n) })),
  });
  await call(project.id, skew.id, "finish", { status: "done" });
  const stages = await pipelineOf(project.id);
  return { project, skew: stages[2], stages };
}

function addFix(projectId: string, stageId: string, step = "fix_skew") {
  return call(projectId, stageId, "fix", { step, stepVersion: 1, pageCount: 2, inputIds: [] });
}

test("a config isn't changed while another stage runs: it would replace the running one (found 2026-11-17, the code review)", async () => {
  const { project, skew } = await analyzedProject("config-running.pdf");
  const layout = (await pipelineOf(project.id))[3];
  assert.equal((await call(project.id, layout.id, "start", { stepVersion: 1, config: {}, stageKey: RECIPE_KEY(6), pageCount: 2, inputIds: [] })).status, 200);

  const refused = await call(project.id, skew.id, "config", { config: { maxAngle: 3 } }, "PUT");
  assert.equal(refused.status, 409);
  assert.equal((await json<{ code: string }>(refused)).code, "running");
  const stages = await pipelineOf(project.id);
  assert.equal(stages[2].id, skew.id);
  assert.equal(stages[3].id, layout.id);
  assert.equal(stages[3].status, "running");

  // Once it has stopped, the change is made.
  await call(project.id, layout.id, "stop");
  assert.equal((await call(project.id, skew.id, "config", { config: { maxAngle: 3 } }, "PUT")).status, 200);
});

test("every route of a stage refuses a stage that isn't in the project's pipeline, before anything else", async () => {
  const { project, skew } = await analyzedProject("no-stage.pdf");
  const other = await createdProject("other-stage.pdf");
  const actions: [string, string][] = [
    ["config", "PUT"], ["start", "POST"], ["outputs", "POST"], ["heartbeat", "POST"], ["finish", "POST"], ["stop", "POST"],
    ["fix", "POST"], ["edit", "POST"], ["resolve", "POST"], ["review", "POST"], ["human-review", "POST"], ["drop", "POST"],
    ["llm", "POST"], ["llm-calls/x/unusable", "POST"],
  ];
  for (const [action, method] of actions) {
    for (const [pid, sid] of [[project.id, "no-such-stage"], [other.id, skew.id]]) {
      const response = await call(pid, sid, action, {}, method);
      assert.equal(response.status, 404, `${method} ${action}`);
    }
  }
});

test("a manual stage is added WIP after a done stage, saved as the user works, and finished", async () => {
  const { project, skew, stages } = await analyzedProject("fix.pdf");
  const response = await addFix(project.id, skew.id);
  assert.equal(response.status, 200);
  const { stageId } = (await response.json()) as { stageId: string };

  let pipeline = await pipelineOf(project.id);
  assert.deepEqual(
    pipeline.map((s) => [s.step, s.status]),
    [["ingest", "done"], ["rasterize", "done"], ["skew_analysis", "done"], ["fix_skew", "wip"], ["layout", "planned"], ["analyze", "planned"], ["extract", "planned"], ["review", "planned"], ["apply_review", "planned"], ["build_mei", "planned"], ["engrave", "planned"]],
  );
  // The planned layout keeps its row.
  assert.equal(pipeline[4].id, stages[3].id);

  // Saving a page again overwrites it.
  const parent = skew.outputs[0].id;
  await call(project.id, stageId, "outputs", {
    outputs: [{ item: "p1", type: "lines", contentSha256: LINES(1), parentOutputId: parent }],
  });
  await call(project.id, stageId, "outputs", {
    outputs: [{ item: "p1", type: "lines", contentSha256: LINES(3), parentOutputId: parent }],
  });
  pipeline = await pipelineOf(project.id);
  assert.deepEqual(pipeline[3].outputs.map((o) => [o.item, o.contentSha256]), [["p1", LINES(3)]]);

  // A WIP stage can't fail or start; it can be finished.
  assert.equal((await call(project.id, stageId, "finish", { status: "failed", error: "x" })).status, 409);
  assert.equal((await call(project.id, stageId, "finish", { status: "done", note: "1 page changed" })).status, 204);
  pipeline = await pipelineOf(project.id);
  assert.equal(pipeline[3].status, "done");
  assert.equal(pipeline[3].note, "1 page changed");
  // A done stage's outputs can't change any more.
  const late = await call(project.id, stageId, "outputs", {
    outputs: [{ item: "p2", type: "lines", contentSha256: LINES(2) }],
  });
  assert.equal(late.status, 409);
});

test("a fix can't follow the same stage twice, nor a stage that isn't done, nor be anything but manual", async () => {
  const { project, skew, stages } = await analyzedProject("twice.pdf");
  assert.equal((await addFix(project.id, skew.id)).status, 200);
  assert.equal((await addFix(project.id, skew.id)).status, 409);
  assert.equal((await addFix(project.id, stages[3].id)).status, 409); // layout, planned
  assert.equal((await addFix(project.id, skew.id, "layout")).status, 400);
});

test("a second fix of the same stage goes after the first, which stays, WIP or finished", async () => {
  const { project, skew } = await analyzedProject("second.pdf");
  const { stageId: first } = (await (await addFix(project.id, skew.id)).json()) as { stageId: string };
  // (Any manual step can be sent; which fixes fit after which stage is the app's business.)
  const response = await addFix(project.id, skew.id, "fix_layout");
  assert.equal(response.status, 200);
  const pipeline = await pipelineOf(project.id);
  assert.deepEqual(
    pipeline.map((s) => [s.step, s.status]),
    [["ingest", "done"], ["rasterize", "done"], ["skew_analysis", "done"], ["fix_skew", "wip"], ["fix_layout", "wip"], ["layout", "planned"], ["analyze", "planned"], ["extract", "planned"], ["review", "planned"], ["apply_review", "planned"], ["build_mei", "planned"], ["engrave", "planned"]],
  );
  assert.equal(pipeline[3].id, first);
  // Neither can be added again after the same stage.
  assert.equal((await addFix(project.id, skew.id)).status, 409);
  assert.equal((await addFix(project.id, skew.id, "fix_layout")).status, 409);
});

test("adding a fix replaces the stages after it that ran; a change before a manual stage carries it", async () => {
  const { project, skew } = await analyzedProject("replace.pdf");
  const layout = (await pipelineOf(project.id))[3];
  await call(project.id, layout.id, "start", { stepVersion: 1, config: {}, stageKey: RECIPE_KEY(9), pageCount: 2, inputIds: [] });
  await call(project.id, layout.id, "finish", { status: "done" });

  await addFix(project.id, skew.id);
  let pipeline = await pipelineOf(project.id);
  assert.equal(pipeline[4].step, "layout");
  assert.equal(pipeline[4].status, "planned");
  assert.notEqual(pipeline[4].id, layout.id);

  // A config change in rasterize: skew_analysis and layout get planned copies, fix_skew is carried, WIP.
  await call(project.id, pipeline[1].id, "config", { config: { pages: "1", dpi: 300 } }, "PUT");
  pipeline = await pipelineOf(project.id);
  assert.deepEqual(
    pipeline.map((s) => [s.step, s.status, s.carried]),
    [["ingest", "done", false], ["rasterize", "planned", false], ["skew_analysis", "planned", false], ["fix_skew", "wip", true], ["layout", "planned", false], ["analyze", "planned", false], ["extract", "planned", false], ["review", "planned", false], ["apply_review", "planned", false], ["build_mei", "planned", false], ["engrave", "planned", false]],
  );
});

// A project with a finished fix_skew after skew_analysis, then rasterize's config changed: fix_skew is carried, and
// rasterize and skew_analysis run again (here with the outputs given).
async function carriedProject(filename: string) {
  const { project, skew } = await analyzedProject(filename);
  const added = await call(project.id, skew.id, "fix", { step: "fix_skew", stepVersion: 1, pageCount: 2, inputIds: skew.outputs.map((o) => o.id) });
  const { stageId: fix } = (await added.json()) as { stageId: string };
  await call(project.id, fix, "outputs", { outputs: [{ item: "p1", type: "lines", contentSha256: LINES(5), parentOutputId: skew.outputs[0].id }] });
  await call(project.id, fix, "finish", { status: "done" });
  await call(project.id, (await pipelineOf(project.id))[1].id, "config", { config: { pages: "1-2", dpi: 200 } }, "PUT");
  const run = async (index: number, type: string, key: (n: number) => Record<string, string>) => {
    const stage = (await pipelineOf(project.id))[index];
    await call(project.id, stage.id, "start", { stepVersion: 1, config: {}, stageKey: crypto.randomUUID().replace(/-/g, "").repeat(2), pageCount: 2, inputIds: [] });
    await call(project.id, stage.id, "outputs", { outputs: [1, 2].map((n) => ({ item: `p${n}`, type, ...key(n) })) });
    await call(project.id, stage.id, "finish", { status: "done" });
  };
  return { project, fix, skew, run };
}

test("a manual stage's saves are counted per quarter of an hour; a running stage's outputs aren't", async () => {
  const { project, skew } = await analyzedProject("saves.pdf");
  const added = await call(project.id, skew.id, "fix", { step: "fix_skew", stepVersion: 1, pageCount: 2, inputIds: skew.outputs.map((o) => o.id) });
  const { stageId: fix } = (await added.json()) as { stageId: string };
  for (const n of [4, 5, 6]) {
    const saved = await call(project.id, fix, "outputs", { outputs: [{ item: "p1", type: "lines", contentSha256: LINES(n), parentOutputId: skew.outputs[0].id }] });
    assert.equal(saved.status, 200);
  }
  const { results } = await env.DB.prepare("SELECT stage_id, quarter, saves FROM manual_saves").all<{ stage_id: string; quarter: number; saves: number }>();
  assert.equal(results.length >= 1 && results.length <= 2, true); // the saves may straddle a quarter's end
  assert.ok(results.every((r) => r.stage_id === fix && r.quarter % (15 * 60 * 1000) === 0));
  assert.equal(results.reduce((n, r) => n + r.saves, 0), 3);
});

test("a carried manual stage is kept when what it reads is the same, as it was, and can't be edited before", async () => {
  const { project, fix, skew, run } = await carriedProject("keep.pdf");
  // Not its turn yet: it can't be resolved, edited or saved.
  assert.equal((await call(project.id, fix, "resolve", { inputIds: [] })).status, 409);
  assert.equal((await call(project.id, fix, "edit")).status, 409);
  await run(1, "page_image", (n) => ({ recipeKey: RECIPE_KEY(n + 2) }));
  await run(2, "skew", (n) => ({ contentSha256: LINES(n) })); // the same lines as before
  const skewNow = (await pipelineOf(project.id))[2];
  assert.notEqual(skewNow.id, skew.id);
  const response = await call(project.id, fix, "resolve", { inputIds: skewNow.outputs.map((o) => o.id) });
  assert.equal(response.status, 200);
  const { kept, pipeline } = (await response.json()) as { kept: boolean; pipeline: { stages: StageJson[] } };
  assert.equal(kept, true);
  assert.deepEqual(
    pipeline.stages.slice(1, 5).map((s) => [s.step, s.status, s.carried]),
    [["rasterize", "done", false], ["skew_analysis", "done", false], ["fix_skew", "done", false], ["layout", "planned", false]],
  );
  assert.equal(pipeline.stages[3].id, fix);
  assert.equal((await call(project.id, fix, "resolve", { inputIds: [] })).status, 409); // not waiting any more
});

// Found in the code review (A3, A23): `resolve` bound every input id in one statement, and `start`, `outputs`, `fix` and
// `human-review` wrote one statement per input id: over D1's limits (100 bound parameters, 50 statements per request)
// with a 100-system score, though never locally. The Node host's limits mode enforces them (testPlatform.ts).
test("a stage that reads 150 outputs is started, its outputs made from them, fixed and kept at its turn, within D1's limits", async () => {
  const project = await createdProject("many.pdf");
  const many = Array.from({ length: 150 }, (_, i) => i + 1);
  const hash = (n: number, salt = 0) => (n + salt * 1000).toString(16).padStart(64, "0");
  const runStage = async (index: number, type: string, salt: number, inputIds: (ids: string[]) => string[]) => {
    const stages = await pipelineOf(project.id);
    const before = stages[index - 1].outputs.map((o) => o.id as string);
    const started = await call(project.id, stages[index].id, "start", { stepVersion: 1, config: {}, stageKey: crypto.randomUUID().replace(/-/g, "").repeat(2), pageCount: 150, inputIds: inputIds(before) });
    assert.equal(started.status, 200, await started.clone().text());
    for (let i = 0; i < many.length; i += 10) {
      const outputs = many.slice(i, i + 10).map((n) => ({ item: `p${n}`, type, contentSha256: hash(n, salt), inputIds: n === 1 ? before : [] }));
      const saved = await call(project.id, stages[index].id, "outputs", { outputs });
      assert.equal(saved.status, 200, await saved.clone().text());
    }
    assert.ok((await call(project.id, stages[index].id, "finish", { status: "done" })).ok);
  };
  await runStage(1, "page_image", 1, (ids) => ids);
  await runStage(2, "skew", 2, (ids) => ids);
  const [, , skew] = await pipelineOf(project.id);
  assert.equal(skew.outputs.length, 150);
  const inputs = await env.DB.prepare("SELECT COUNT(*) AS n FROM output_inputs oi JOIN outputs o ON o.id = oi.output_id WHERE o.stage_id = ?").bind(skew.id).first<{ n: number }>();
  assert.equal(inputs?.n, 150);
  const added = await call(project.id, skew.id, "fix", { step: "fix_skew", stepVersion: 1, pageCount: 150, inputIds: skew.outputs.map((o) => o.id) });
  assert.equal(added.status, 200, await added.clone().text());
  const { stageId: fix } = (await added.json()) as { stageId: string };
  await call(project.id, fix, "finish", { status: "done" });
  await call(project.id, (await pipelineOf(project.id))[1].id, "config", { config: { dpi: 200 } }, "PUT");
  await runStage(1, "page_image", 3, (ids) => ids);
  await runStage(2, "skew", 2, (ids) => ids); // the same lines as before
  const skewNow = (await pipelineOf(project.id))[2];
  const resolved = await call(project.id, fix, "resolve", { inputIds: skewNow.outputs.map((o) => o.id) });
  assert.equal(resolved.status, 200, await resolved.clone().text());
  assert.equal(((await resolved.json()) as { kept: boolean }).kept, true);
});

test("the project list says where each pipeline is: its first stage not done, a carried one included", async () => {
  const listed = async (id: string) => {
    const current = ((await (await app.request("/api/projects", {}, env)).json()) as { id: string; current: unknown }[]).find((p) => p.id === id)!.current;
    // The same stage as the pipeline's first not done, as the web finds it (`firstNotDone`), in the same state.
    const stages = await pipelineOf(id);
    const first = stages.find((s) => s.carried || s.status !== "done");
    assert.deepEqual(current, first ? { step: first.step, status: first.status, interrupted: first.interrupted, carried: first.carried } : null);
    return current;
  };
  const fresh = await createdProject("where-fresh.pdf");
  assert.deepEqual(await listed(fresh.id), { step: "rasterize", status: "planned", interrupted: false, carried: false });
  const { response } = await startRasterize(fresh.id);
  assert.equal(response.status, 200);
  assert.deepEqual(await listed(fresh.id), { step: "rasterize", status: "running", interrupted: false, carried: false });
  // Interrupted, by the Worker's clock: its heartbeat is too old.
  await env.DB.prepare("UPDATE stages SET heartbeat_at = '2026-01-01T00:00:00.000Z' WHERE status = 'running' AND id IN (SELECT stage_id FROM pipeline_entries WHERE project_id = ?)").bind(fresh.id).run();
  assert.deepEqual(await listed(fresh.id), { step: "rasterize", status: "running", interrupted: true, carried: false });

  const { project, run } = await carriedProject("where-carried.pdf");
  assert.deepEqual(await listed(project.id), { step: "rasterize", status: "planned", interrupted: false, carried: false });
  await run(1, "page_image", (n) => ({ recipeKey: RECIPE_KEY(n + 2) }));
  await run(2, "skew", (n) => ({ contentSha256: LINES(n) }));
  // The finished fix_skew waits for its turn: the pipeline is there, although the stage is done.
  assert.deepEqual(await listed(project.id), { step: "fix_skew", status: "done", interrupted: false, carried: true });

  await env.DB.prepare("UPDATE stages SET status = 'done' WHERE id IN (SELECT stage_id FROM pipeline_entries WHERE project_id = ?)").bind(fresh.id).run();
  assert.equal(await listed(fresh.id), null);
});

test("a carried manual stage is dropped when what it reads changed, and the stages after it move up", async () => {
  const { project, fix, run } = await carriedProject("change.pdf");
  await run(1, "page_image", (n) => ({ recipeKey: RECIPE_KEY(n + 2) }));
  await run(2, "skew", (n) => ({ contentSha256: LINES(n + 2) })); // other lines
  const skewNow = (await pipelineOf(project.id))[2];
  const response = await call(project.id, fix, "resolve", { inputIds: skewNow.outputs.map((o) => o.id) });
  const { kept, pipeline } = (await response.json()) as { kept: boolean; pipeline: { stages: StageJson[] } };
  assert.equal(kept, false);
  assert.deepEqual(pipeline.stages.map((s) => s.step), ["ingest", "rasterize", "skew_analysis", "layout", "analyze", "extract", "review", "apply_review", "build_mei", "engrave"]);
  const { results } = await env.DB.prepare("SELECT position FROM pipeline_entries WHERE project_id = ? ORDER BY position")
    .bind(project.id)
    .all<{ position: number }>();
  assert.deepEqual(results.map((r) => r.position), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

// A project whose finished fix_skew was dropped at its turn, its inputs having changed: the skew_analysis it came after.
async function droppedProject(filename: string) {
  const { project, fix, run } = await carriedProject(filename);
  await run(1, "page_image", (n) => ({ recipeKey: RECIPE_KEY(n + 2) }));
  await run(2, "skew", (n) => ({ contentSha256: LINES(n + 2) }));
  const skew = (await pipelineOf(project.id))[2];
  await call(project.id, fix, "resolve", { inputIds: skew.outputs.map((o) => o.id) });
  return { project, fix, skew };
}

type DroppedJson = { id: number; afterStageId: string; step: string };

async function droppedOf(projectId: string): Promise<DroppedJson[]> {
  const response = await app.request(`/api/projects/${projectId}/pipeline`, {}, env);
  return ((await response.json()) as { dropped: DroppedJson[] }).dropped;
}

function dismiss(projectId: string, id: number) {
  return app.request(`/api/projects/${projectId}/dropped/${id}`, { method: "DELETE" }, env);
}

test("a stage dropped at its turn leaves a card after the stage it came after, until dismissed", async () => {
  const { project, skew } = await droppedProject("card.pdf");
  const dropped = await droppedOf(project.id);
  assert.deepEqual(dropped.map((d) => [d.afterStageId, d.step]), [[skew.id, "fix_skew"]]);
  // A change after it leaves it.
  const layout = (await pipelineOf(project.id))[3];
  assert.equal((await call(project.id, layout.id, "config", { config: { minGap: 3 } }, "PUT")).status, 200);
  assert.equal((await droppedOf(project.id)).length, 1);
  assert.equal((await dismiss(project.id, dropped[0].id)).status, 200);
  assert.deepEqual(await droppedOf(project.id), []);
  assert.equal((await dismiss(project.id, dropped[0].id)).status, 404);
});

test("a dropped stage's card goes with a change before it, or a stage of the same step added there", async () => {
  const first = await droppedProject("card-change.pdf");
  await call(first.project.id, (await pipelineOf(first.project.id))[1].id, "config", { config: { pages: "1", dpi: 300 } }, "PUT");
  assert.deepEqual(await droppedOf(first.project.id), []);

  const second = await droppedProject("card-again.pdf");
  // Another fix there leaves it; the same fix again takes it.
  assert.equal((await addFix(second.project.id, second.skew.id, "fix_layout")).status, 200);
  assert.equal((await droppedOf(second.project.id)).length, 1);
  assert.equal((await addFix(second.project.id, second.skew.id)).status, 200);
  assert.deepEqual(await droppedOf(second.project.id), []);
});

test("editing a finished manual stage puts a WIP copy in its place; the old one stays", async () => {
  const { project, skew } = await analyzedProject("edit.pdf");
  const { stageId } = (await (await addFix(project.id, skew.id)).json()) as { stageId: string };
  await call(project.id, stageId, "outputs", {
    outputs: [1, 2].map((n) => ({ item: `p${n}`, type: "lines", contentSha256: LINES(n), parentOutputId: skew.outputs[n - 1].id })),
  });
  // Only a finished manual stage can be edited.
  assert.equal((await call(project.id, stageId, "edit")).status, 409);
  assert.equal((await call(project.id, skew.id, "edit")).status, 409);
  await call(project.id, stageId, "finish", { status: "done" });

  const response = await call(project.id, stageId, "edit");
  assert.equal(response.status, 200);
  const edited = ((await response.json()) as { stageId: string }).stageId;
  const pipeline = await pipelineOf(project.id);
  assert.equal(pipeline[3].id, edited);
  assert.equal(pipeline[3].status, "wip");
  assert.deepEqual(pipeline[3].outputs.map((o) => [o.item, o.contentSha256]), [["p1", LINES(1)], ["p2", LINES(2)]]);
  const old = await env.DB.prepare("SELECT status FROM stages WHERE id = ?").bind(stageId).first<{ status: string }>();
  assert.equal(old?.status, "done");
  const row = await env.DB.prepare("SELECT replaces_stage_id FROM stages WHERE id = ?").bind(edited).first();
  assert.equal(row?.replaces_stage_id, stageId);
});

test("dropping a manual stage takes it out and moves the later stages up; recipe stages can't be dropped", async () => {
  const { project, skew } = await analyzedProject("drop.pdf");
  const { stageId } = (await (await addFix(project.id, skew.id)).json()) as { stageId: string };
  assert.equal((await call(project.id, skew.id, "drop")).status, 409);
  assert.equal((await call(project.id, stageId, "drop")).status, 200);
  const pipeline = await pipelineOf(project.id);
  assert.deepEqual(pipeline.map((s) => s.step), ["ingest", "rasterize", "skew_analysis", "layout", "analyze", "extract", "review", "apply_review", "build_mei", "engrave"]);
  const { results } = await env.DB.prepare("SELECT position FROM pipeline_entries WHERE project_id = ? ORDER BY position")
    .bind(project.id)
    .all<{ position: number }>();
  assert.deepEqual(results.map((r) => r.position), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

// Further reviews (docs/stages/music.md, `apply_review`): added after any Apply review, right after it, with an Apply
// review of their own; dropped with it; carried through a re-run like a manual stage, kept only if what it reads is the
// same.
test("a further review that ran gets a new model config \"for every stage after it\": planned with it, not carried", async () => {
  // Found 2026-11-07, decided 2026-11-09 (docs/overview.md §5.5): asking for a config for every stage after a change
  // reaches the further reviews too, which then run again with it instead of waiting to be kept or dropped.
  await env.DB.prepare(
    "INSERT OR IGNORE INTO model_configs (id, name, provider, model_string, family, pricing_kind, created_at) VALUES ('later-model', 'Later model', 'fake', 'later-model', 'fake', 'free', '2026-10-01')",
  ).run();
  const project = await createdProject("further-config.pdf");
  const run = async (index: number) => {
    const stage = (await pipelineOf(project.id))[index];
    const config = (stage.config as Record<string, unknown> | null) ?? {};
    assert.equal((await call(project.id, stage.id, "start", { stepVersion: 1, config, stageKey: crypto.randomUUID().replace(/-/g, "").repeat(2), pageCount: 1, inputIds: [] })).status, 200);
    assert.equal((await call(project.id, stage.id, "outputs", { outputs: [{ item: "", type: "x", contentSha256: await putContent(`stage ${index}`) }] })).status, 200);
    assert.equal((await call(project.id, stage.id, "finish", { status: "done" })).status, 204);
  };
  const { stageId } = (await (await call(project.id, (await pipelineOf(project.id))[7].id, "review")).json()) as { stageId: string };
  for (let i = 1; i <= 9; i++) await run(i);
  const layout = (await pipelineOf(project.id))[3];

  // Without "for every stage after it": the further review is carried, with its old config.
  assert.equal((await call(project.id, layout.id, "config", { config: { modelConfigId: "fake-model", other: 1 } }, "PUT")).status, 200);
  let pipeline = await pipelineOf(project.id);
  assert.deepEqual([pipeline[8].id, pipeline[8].carried], [stageId, true]);
  for (let i = 3; i <= 7; i++) await run(i);
  await call(project.id, stageId, "resolve", { inputIds: [] });
  for (let i = 8; i <= 9; i++) if ((await pipelineOf(project.id))[i]?.status === "planned") await run(i);

  // With it: a planned copy with the new config, in its place, and its Apply review too.
  const now = (await pipelineOf(project.id))[3];
  assert.equal((await call(project.id, now.id, "config", { config: { modelConfigId: "later-model" }, applyModelConfigToLater: true }, "PUT")).status, 200);
  pipeline = await pipelineOf(project.id);
  assert.deepEqual(pipeline.map((s) => s.step), ["ingest", "rasterize", "skew_analysis", "layout", "analyze", "extract", "review", "apply_review", "review", "apply_review", "build_mei", "engrave"]);
  assert.deepEqual(pipeline.slice(6, 10).map((s) => [s.status, s.carried, s.inRecipe, s.config]), [
    ["planned", false, true, { modelConfigId: "later-model" }],
    ["planned", false, true, { modelConfigId: "later-model" }],
    ["planned", false, false, { modelConfigId: "later-model" }],
    ["planned", false, false, { modelConfigId: "later-model" }],
  ]);
  assert.notEqual(pipeline[8].id, stageId);
});

test("a further review: added after an Apply review with its own, dropped with it, carried through a re-run", async () => {
  const project = await createdProject("further.pdf");
  const steps = async () => (await pipelineOf(project.id)).map((s) => s.step);
  // Runs the stage at `index`: done, with one output whose content is `text`, having read `inputIds`.
  const run = async (index: number, text: string, inputIds: string[] = []) => {
    const stage = (await pipelineOf(project.id))[index];
    const config = (stage.config as Record<string, unknown> | null) ?? {};
    assert.equal((await call(project.id, stage.id, "start", { stepVersion: 1, config, stageKey: crypto.randomUUID().replace(/-/g, "").repeat(2), pageCount: 1, inputIds })).status, 200);
    assert.equal((await call(project.id, stage.id, "outputs", { outputs: [{ item: "", type: "x", contentSha256: await putContent(text) }] })).status, 200);
    assert.equal((await call(project.id, stage.id, "finish", { status: "done" })).status, 204);
    return (await pipelineOf(project.id))[index];
  };
  let pipeline = await pipelineOf(project.id);
  // Only after an Apply review.
  assert.equal((await call(project.id, pipeline[6].id, "review")).status, 409);
  const added = await call(project.id, pipeline[7].id, "review");
  assert.equal(added.status, 200);
  const { stageId } = (await added.json()) as { stageId: string };
  pipeline = await pipelineOf(project.id);
  assert.deepEqual(pipeline.map((s) => s.step), ["ingest", "rasterize", "skew_analysis", "layout", "analyze", "extract", "review", "apply_review", "review", "apply_review", "build_mei", "engrave"]);
  assert.equal(pipeline[8].id, stageId);
  assert.deepEqual(pipeline.slice(6, 10).map((s) => [s.status, s.inRecipe, s.config]), [
    ["planned", true, { modelConfigId: "fake-model" }],
    ["planned", true, { modelConfigId: "fake-model" }],
    ["planned", false, { modelConfigId: "fake-model" }],
    ["planned", false, { modelConfigId: "fake-model" }],
  ]);
  // The recipe's review can't be dropped, nor an Apply review by itself.
  assert.equal((await call(project.id, pipeline[6].id, "drop")).status, 409);
  assert.equal((await call(project.id, pipeline[9].id, "drop")).status, 409);

  // Everything runs; the further review reads the first Apply review's output.
  for (let i = 1; i <= 7; i++) await run(i, `stage ${i}`);
  const firstApply = (await pipelineOf(project.id))[7];
  await run(8, "further review", firstApply.outputs.map((o) => o.id as string));
  await run(9, "its apply");

  // A change before them: the further review is carried, its Apply review replaced by a planned copy.
  const extract = (await pipelineOf(project.id))[5];
  assert.equal((await call(project.id, extract.id, "config", { config: { modelConfigId: "fake-model", other: 1 } }, "PUT")).status, 200);
  pipeline = await pipelineOf(project.id);
  assert.deepEqual(pipeline.slice(8).map((s) => [s.step, s.status, s.carried]), [
    ["review", "done", true],
    ["apply_review", "planned", false],
    ["build_mei", "planned", false],
    ["engrave", "planned", false],
  ]);
  assert.equal(pipeline[8].id, stageId);
  // The stages before it run again to the same result: it is kept, as it was.
  for (let i = 5; i <= 7; i++) await run(i, `stage ${i}`);
  const same = (await pipelineOf(project.id))[7].outputs.map((o) => o.id as string);
  const kept = (await (await call(project.id, stageId, "resolve", { inputIds: same })).json()) as { kept: boolean; pipeline: { stages: StageJson[] } };
  assert.equal(kept.kept, true);
  assert.deepEqual(kept.pipeline.stages.slice(8).map((s) => [s.step, s.status, s.carried]), [
    ["review", "done", false],
    ["apply_review", "planned", false],
    ["build_mei", "planned", false],
    ["engrave", "planned", false],
  ]);

  // Again, to another result: it is dropped with its Apply review, one card for the pair.
  await run(9, "its apply");
  assert.equal((await call(project.id, (await pipelineOf(project.id))[5].id, "config", { config: { modelConfigId: "fake-model", other: 2 } }, "PUT")).status, 200);
  for (let i = 5; i <= 6; i++) await run(i, `stage ${i}`);
  const other = (await run(7, "another transcription")).outputs.map((o) => o.id as string);
  const dropped = (await (await call(project.id, stageId, "resolve", { inputIds: other })).json()) as { kept: boolean; pipeline: { stages: StageJson[]; dropped: DroppedJson[] } };
  assert.equal(dropped.kept, false);
  assert.deepEqual(dropped.pipeline.stages.map((s) => s.step), ["ingest", "rasterize", "skew_analysis", "layout", "analyze", "extract", "review", "apply_review", "build_mei", "engrave"]);
  assert.deepEqual(dropped.pipeline.dropped.map((d) => d.step), ["review"]);

  // Added again and dropped by the user: the pair goes.
  const again = (await (await call(project.id, (await pipelineOf(project.id))[7].id, "review")).json()) as { stageId: string };
  assert.equal((await steps()).length, 12);
  assert.equal((await call(project.id, again.stageId, "drop")).status, 200);
  assert.deepEqual(await steps(), ["ingest", "rasterize", "skew_analysis", "layout", "analyze", "extract", "review", "apply_review", "build_mei", "engrave"]);
});

// Human reviews (docs/stages/music.md, `human_review`): added WIP after a done Apply review, right after it, with a
// planned Apply review of its own; never as a fix; finished, edited, dropped with its Apply review, carried.
test("a human review: added after a done Apply review with its own, finished, edited, dropped with it, carried", async () => {
  const project = await createdProject("human.pdf");
  const steps = async () => (await pipelineOf(project.id)).map((s) => s.step);
  const run = async (index: number, text: string, inputIds: string[] = []) => {
    const stage = (await pipelineOf(project.id))[index];
    const config = (stage.config as Record<string, unknown> | null) ?? {};
    assert.equal((await call(project.id, stage.id, "start", { stepVersion: 1, config, stageKey: crypto.randomUUID().replace(/-/g, "").repeat(2), pageCount: 1, inputIds })).status, 200);
    assert.equal((await call(project.id, stage.id, "outputs", { outputs: [{ item: "", type: "x", contentSha256: await putContent(text) }] })).status, 200);
    assert.equal((await call(project.id, stage.id, "finish", { status: "done" })).status, 204);
    return (await pipelineOf(project.id))[index];
  };
  const start = (inputIds: string[]) => ({ stepVersion: 1, pageCount: 1, inputIds });
  let pipeline = await pipelineOf(project.id);
  // Only after a done Apply review, and never as a fix.
  assert.equal((await call(project.id, pipeline[7].id, "human-review", start([]))).status, 409);
  for (let i = 1; i <= 7; i++) await run(i, `stage ${i}`);
  pipeline = await pipelineOf(project.id);
  assert.equal((await call(project.id, pipeline[6].id, "human-review", start([]))).status, 409);
  assert.equal((await call(project.id, pipeline[7].id, "fix", { step: "human_review", ...start([]) })).status, 409);
  const applyOutputs = pipeline[7].outputs.map((o) => o.id as string);
  const added = await call(project.id, pipeline[7].id, "human-review", start(applyOutputs));
  assert.equal(added.status, 200);
  const { stageId } = (await added.json()) as { stageId: string };
  pipeline = await pipelineOf(project.id);
  assert.deepEqual(pipeline.map((s) => s.step), ["ingest", "rasterize", "skew_analysis", "layout", "analyze", "extract", "review", "apply_review", "human_review", "apply_review", "build_mei", "engrave"]);
  assert.equal(pipeline[8].id, stageId);
  assert.deepEqual(pipeline.slice(8, 10).map((s) => [s.status, s.inRecipe, s.config]), [
    ["wip", false, {}],
    ["planned", false, { modelConfigId: "fake-model" }],
  ]);
  // Its Apply review can't be dropped by itself.
  assert.equal((await call(project.id, pipeline[9].id, "drop")).status, 409);

  // Saved, finished; its Apply review runs.
  assert.equal((await call(project.id, stageId, "outputs", { outputs: [{ item: "", type: "human_review", contentSha256: await putContent("no entries") }] })).status, 200);
  assert.equal((await call(project.id, stageId, "finish", { status: "done" })).status, 204);
  await run(9, "its apply");
  // Edited: a WIP copy in its place, its Apply review replaced by a planned copy.
  const edited = (await (await call(project.id, stageId, "edit")).json()) as { stageId: string };
  pipeline = await pipelineOf(project.id);
  assert.deepEqual(pipeline.slice(8, 10).map((s) => [s.step, s.status]), [["human_review", "wip"], ["apply_review", "planned"]]);
  assert.equal(pipeline[8].id, edited.stageId);
  assert.equal((await call(project.id, edited.stageId, "finish", { status: "done" })).status, 204);

  // A change before it: carried, and dropped at its turn when what it reads changed, with its Apply review, one card.
  assert.equal((await call(project.id, (await pipelineOf(project.id))[5].id, "config", { config: { modelConfigId: "fake-model", other: 1 } }, "PUT")).status, 200);
  pipeline = await pipelineOf(project.id);
  assert.deepEqual(pipeline.slice(8).map((s) => [s.step, s.status, s.carried]), [
    ["human_review", "done", true],
    ["apply_review", "planned", false],
    ["build_mei", "planned", false],
    ["engrave", "planned", false],
  ]);
  for (let i = 5; i <= 6; i++) await run(i, `stage ${i}`);
  const other = (await run(7, "another transcription")).outputs.map((o) => o.id as string);
  const dropped = (await (await call(project.id, edited.stageId, "resolve", { inputIds: other })).json()) as { kept: boolean; pipeline: { stages: StageJson[]; dropped: DroppedJson[] } };
  assert.equal(dropped.kept, false);
  assert.deepEqual(dropped.pipeline.stages.map((s) => s.step), ["ingest", "rasterize", "skew_analysis", "layout", "analyze", "extract", "review", "apply_review", "build_mei", "engrave"]);
  assert.deepEqual(dropped.pipeline.dropped.map((d) => d.step), ["human_review"]);

  // Added again there: the card goes. Dropped by the user: the pair goes.
  const applyNow = (await pipelineOf(project.id))[7];
  const again = (await (await call(project.id, applyNow.id, "human-review", start([]))).json()) as { stageId: string; pipeline: { dropped: DroppedJson[] } };
  assert.deepEqual(again.pipeline.dropped, []);
  assert.equal((await steps()).length, 12);
  assert.equal((await call(project.id, again.stageId, "drop")).status, 200);
  assert.deepEqual(await steps(), ["ingest", "rasterize", "skew_analysis", "layout", "analyze", "extract", "review", "apply_review", "build_mei", "engrave"]);
});

async function inRecipe(stageId: string): Promise<number | undefined> {
  return (await env.DB.prepare("SELECT in_recipe FROM stages WHERE id = ?").bind(stageId).first<{ in_recipe: number }>())?.in_recipe;
}

test("the recipe's stages are marked as such, and so is every stage that replaces one; manual stages aren't", async () => {
  const { project, skew } = await analyzedProject("recipe.pdf");
  for (const stage of await pipelineOf(project.id)) assert.equal(await inRecipe(stage.id), 1, String(stage.step));

  // A fix, and its edit, are the user's.
  const { stageId: fix } = (await (await addFix(project.id, skew.id)).json()) as { stageId: string };
  assert.equal(await inRecipe(fix), 0);
  await call(project.id, fix, "finish", { status: "done" });
  const { stageId: edited } = (await (await call(project.id, fix, "edit")).json()) as { stageId: string };
  assert.equal(await inRecipe(edited), 0);
  await call(project.id, edited, "finish", { status: "done" });

  // A config change of a recipe stage that ran: the new planned one is the recipe's, and so are the planned copies
  // after it; the carried fix stays the user's.
  const before = await pipelineOf(project.id);
  await call(project.id, before[2].id, "config", { config: { maxAngle: 3 } }, "PUT");
  const after = await pipelineOf(project.id);
  assert.notEqual(after[2].id, before[2].id);
  assert.deepEqual(
    await Promise.all(after.map(async (s) => [s.step, await inRecipe(s.id)])),
    [["ingest", 1], ["rasterize", 1], ["skew_analysis", 1], ["fix_skew", 0], ["layout", 1], ["analyze", 1], ["extract", 1], ["review", 1], ["apply_review", 1], ["build_mei", 1], ["engrave", 1]],
  );

  // A stopped recipe stage's planned replacement is the recipe's.
  const skewNow = after[2];
  await call(project.id, skewNow.id, "start", { stepVersion: 1, config: { maxAngle: 3 }, stageKey: RECIPE_KEY(6), pageCount: 2, inputIds: [] });
  await call(project.id, skewNow.id, "stop");
  assert.equal(await inRecipe((await pipelineOf(project.id))[2].id), 1);
});

test("issue numbers are reserved per project, never twice", async () => {
  const project = await createdProject("issues.pdf");
  const reserve = async (count: unknown) =>
    app.request(`/api/projects/${project.id}/issue-numbers`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ count }) }, env);
  assert.deepEqual(await (await reserve(3)).json(), { first: 1 });
  assert.deepEqual(await (await reserve(2)).json(), { first: 4 });
  assert.equal((await reserve(0)).status, 400);
  const other = await createdProject("other.pdf");
  const response = await app.request(`/api/projects/${other.id}/issue-numbers`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ count: 1 }) }, env);
  assert.deepEqual(await response.json(), { first: 1 });
});

// Found 2026-11-04: a project whose earlier stages were reused from another project's (the stage cache) has their issues,
// numbered by the other project's counter, while its own counter is still at 1; a later stage then got numbers its issues
// already had. The caller says the largest number it knows of, and the numbering continues above it.
test("issue numbers continue above the largest the caller already knows of", async () => {
  const project = await createdProject("reused.pdf");
  const reserve = async (body: unknown) =>
    (await app.request(`/api/projects/${project.id}/issue-numbers`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, env)).json();
  assert.deepEqual(await reserve({ count: 1, above: 9 }), { first: 10 });
  assert.deepEqual(await reserve({ count: 2, above: 3 }), { first: 11 }); // never back below what was handed out
  assert.deepEqual(await reserve({ count: 1 }), { first: 13 });
  const bad = await app.request(`/api/projects/${project.id}/issue-numbers`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ count: 1, above: -1 }) }, env);
  assert.equal(bad.status, 400);
});

test("a new database has the fake model config as the default", async () => {
  const config = await env.DB.prepare("SELECT name, provider, model_id, model_string, pricing_kind FROM model_configs WHERE id = 'fake-model'").first();
  assert.deepEqual(config, { name: "Fake model", provider: "fake", model_id: "fake", model_string: null, pricing_kind: "free" });
  const setting = async () => (await env.DB.prepare("SELECT value_json FROM settings WHERE key = 'defaultModelConfigId'").first())?.value_json;
  assert.equal(await setting(), '"fake-model"');
});

// Deleting a project (docs/database.md, "Deleting a project").

async function putContent(text: string): Promise<string> {
  const bytes = pdfBytes(text);
  const sha256 = await sha256Hex(bytes);
  assert.equal((await app.request(`/api/content/${sha256}`, { method: "PUT", body: bytes }, env)).status, 204);
  return sha256;
}

async function json<T = unknown>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

const deleteProject = (id: string) => app.request(`/api/projects/${id}`, { method: "DELETE" }, env);

test("deleting a project: gone from every list, its name free, what only it used deleted, what another uses kept", async () => {
  // Two projects on one PDF; the second reuses the first's rasterize stage (the same key).
  const a = await createdProject("shared.pdf");
  const { rasterize } = await startRasterize(a.id, RECIPE_KEY(4));
  await call(a.id, rasterize.id, "outputs", { outputs: [{ item: "p1", type: "page_image", recipeKey: RECIPE_KEY(1) }] });
  await call(a.id, rasterize.id, "finish", { status: "done" });
  const skew = (await pipelineOf(a.id))[2];
  await call(a.id, skew.id, "start", { stepVersion: 1, config: {}, stageKey: RECIPE_KEY(5), pageCount: 1, inputIds: [] });
  const only = await putContent("skew of a only");
  await call(a.id, skew.id, "outputs", { outputs: [{ item: "p1", type: "skew", contentSha256: only }] });
  await call(a.id, skew.id, "finish", { status: "done" });
  await env.DB.prepare(
    "INSERT INTO llm_calls (id, stage_id, model_config_id, request_key, item, round, status, started_at) SELECT 'call-a', ?, id, 'k', 'p1', 1, 'ok', '2026-10-01' FROM model_configs LIMIT 1",
  )
    .bind(skew.id)
    .run();
  const pdf = (await pipelineOf(a.id))[0].outputs[0].contentSha256 as string;
  const b = await json<ProjectJson>(await postProject({ filename: "shared.pdf", sha256: pdf, filenameOnly: true }));
  const bRasterize = (await pipelineOf(b.id))[1];
  const reused = await call(b.id, bRasterize.id, "start", { stepVersion: 1, config: {}, stageKey: RECIPE_KEY(4), pageCount: 1, inputIds: [] });
  assert.equal(((await reused.json()) as { reused: boolean }).reused, true);
  await env.DB.prepare("INSERT INTO image_fingerprints (recipe_key, pdf_sha256, width, height, pixels_sha256, thumbnail, thumbnail_width, thumbnail_height, created_at) VALUES (?, ?, 1, 1, ?, '', 1, 1, '')")
    .bind(RECIPE_KEY(1), pdf, RECIPE_KEY(2))
    .run();

  // A stage that runs can't be deleted from under it.
  const layout = (await pipelineOf(a.id))[3];
  await call(a.id, layout.id, "start", { stepVersion: 1, config: {}, stageKey: RECIPE_KEY(6), pageCount: 1, inputIds: [] });
  const refused = await deleteProject(a.id);
  assert.equal(refused.status, 409);
  assert.equal((await json<{ code: string }>(refused)).code, "running");
  await call(a.id, layout.id, "stop");

  const response = await deleteProject(a.id);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { pdfUnused: false });
  assert.equal((await deleteProject(a.id)).status, 404);
  const listed = await json<ProjectJson[]>(await app.request("/api/projects", {}, env));
  assert.deepEqual(listed.map((p) => p.id), [b.id]);
  assert.equal((await app.request(`/api/projects/${a.id}/pipeline`, {}, env)).status, 404);

  // The shared stage stays as it was; the stage only `a` had is marked, its call too, its outputs deleted.
  const marked = async (id: string) => (await env.DB.prepare("SELECT deleted_at FROM stages WHERE id = ?").bind(id).first<{ deleted_at: string | null }>())?.deleted_at;
  assert.equal(await marked(rasterize.id), null);
  assert.ok(await marked(skew.id));
  assert.ok((await env.DB.prepare("SELECT deleted_at FROM llm_calls WHERE id = 'call-a'").first<{ deleted_at: string | null }>())?.deleted_at);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM outputs WHERE stage_id = ?").bind(skew.id).first<{ n: number }>())?.n, 0);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM outputs WHERE stage_id = ?").bind(rasterize.id).first<{ n: number }>())?.n, 1);
  // The PDF and its fingerprints stay: `b` uses them.
  assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM image_fingerprints WHERE pdf_sha256 = ?").bind(pdf).first<{ n: number }>())?.n, 1);

  // Objects nothing refers to are collected once they are old enough: the content only `a` had, not the PDF.
  assert.equal((await collectOrphans(env, new Date(0))).objects, 0);
  assert.ok((await collectOrphans(env, new Date(Date.now() + 60_000))).objects >= 1);
  assert.equal(await env.STORE.head(`content/${only}`), null);
  assert.ok(await env.STORE.head(`pdfs/${pdf}.pdf`));

  // Deleting the last project on the PDF: its fingerprints go, and the PDF once collected.
  assert.deepEqual(await json(await deleteProject(b.id)), { pdfUnused: true });
  assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM image_fingerprints WHERE pdf_sha256 = ?").bind(pdf).first<{ n: number }>())?.n, 0);
  assert.ok(await marked(rasterize.id)); // no pipeline that isn't deleted has it now
  await collectOrphans(env, new Date(Date.now() + 60_000));
  assert.equal(await env.STORE.head(`pdfs/${pdf}.pdf`), null);
  // A new project with the same name is fine.
  assert.equal((await createdProject("shared.pdf")).name, "shared");
});

test("the costs: paid calls summed per stage, config and quarter of an hour, with what they refer to", async () => {
  const project = await createdProject("costs.pdf");
  await startRasterize(project.id); // pages "1-2"
  await createdProject("free.pdf"); // nothing spent: listed for the average per page all the same
  const layout = (await pipelineOf(project.id))[3];
  await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO model_configs (id, name, provider, model_id, pricing_kind, created_at) VALUES ('paid', 'Opus', 'anthropic', 'claude-opus-5-5', 'list', '2026-10-01')"),
    env.DB.prepare("INSERT OR IGNORE INTO model_configs (id, name, provider, model_string, family, pricing_kind, created_at) VALUES ('free', 'Gemini (free)', 'ai-studio', 'gemini', 'gemini', 'free', '2026-10-01')"),
    // A replaced stage: no longer in any pipeline.
    env.DB.prepare("INSERT INTO stages (id, created_in, step, status, in_recipe, created_at) VALUES ('old-layout', ?, 'layout', 'done', 1, '2026-10-01')").bind(project.id),
    // The pages per project come from rasterize stages that are done (the owner's dec. 42): the one started above,
    // done; a failed one on page 5 doesn't count.
    env.DB.prepare("UPDATE stages SET status = 'done' WHERE step = 'rasterize' AND created_in = ?").bind(project.id),
    env.DB.prepare("INSERT INTO stages (id, created_in, step, status, config_json, in_recipe, created_at, started_at) VALUES ('failed-rasterize', ?, 'rasterize', 'failed', '{\"pages\":\"5\",\"dpi\":300}', 1, '2026-10-01', '2026-10-01')").bind(project.id),
  ]);
  const now = Date.now();
  const at = (minutesAgo: number) => new Date(Math.floor(now / 900_000) * 900_000 - minutesAgo * 60_000 + 60_000).toISOString();
  const calls: [string, string, string, number | null][] = [
    [layout.id, "paid", at(0), 0.1],
    [layout.id, "paid", at(0), 0.2], // the same quarter of an hour
    [layout.id, "paid", at(15), 0.4], // the one before
    ["old-layout", "paid", at(60 * 30), 1], // more than a day ago
    [layout.id, "free", at(0), 0], // free tier: left out
  ];
  await env.DB.batch([
    ...calls.map(([stage, config, startedAt, cost], i) =>
      env.DB.prepare("INSERT INTO llm_calls (id, stage_id, model_config_id, request_key, item, round, status, input_tokens, cost_usd, started_at) VALUES (?, ?, ?, 'k', 'p1', 1, 'ok', 100, ?, ?)").bind(`cost-${i}`, stage, config, cost, startedAt),
    ),
    // Refused with an HTTP error: not billed, left out.
    env.DB.prepare("INSERT INTO llm_calls (id, stage_id, model_config_id, request_key, item, round, status, error_kind, http_status, started_at) VALUES ('refused', ?, 'paid', 'k', 'p1', 1, 'error', 'overloaded', 529, ?)").bind(layout.id, at(0)),
  ]);

  const response = await app.request("/api/costs", {}, env);
  assert.equal(response.status, 200);
  const costs = (await response.json()) as {
    capUsd: number;
    spentLastDayUsd: number;
    points: [string, string, number, number, string][];
    stages: { id: string; step: string; projectId: string; inRecipe: boolean; kept: boolean }[];
    projects: { id: string; name: string; finished: boolean; costUsd: number; pages: number[] }[];
    configs: { id: string }[];
  };
  const quarter = Math.floor(now / 900_000) * 900_000;
  assert.deepEqual(
    costs.points.map(([stage, config, t, usd, outcome]) => [stage, config, (quarter - t) / 60_000, Math.round(usd * 100) / 100, outcome]),
    [["old-layout", "paid", 60 * 30, 1, "ok"], [layout.id, "paid", 15, 0.4, "ok"], [layout.id, "paid", 0, 0.3, "ok"]],
  );
  assert.deepEqual(
    costs.stages.map((s) => [s.id, s.step, s.projectId, s.inRecipe, s.kept]).sort(),
    [[layout.id, "layout", project.id, true, true], ["old-layout", "layout", project.id, true, false]].sort(),
  );
  assert.deepEqual(
    costs.projects.map((p) => [p.name, p.finished, Math.round(p.costUsd * 100) / 100, p.pages]),
    [["costs", false, 1.7, [1, 2]], ["free", false, 0, []]],
  );
  assert.deepEqual(costs.configs.map((m) => m.id), ["paid"]);
  assert.equal(Math.round(costs.spentLastDayUsd * 100) / 100, 0.7);
  assert.equal(costs.capUsd, 1);
  assert.deepEqual((costs as unknown as { unknown: unknown[] }).unknown, []);
});

test("the costs: each point carries its calls' status, an error with a cost told apart by its kind", async () => {
  const project = await createdProject("statuses.pdf");
  const layout = (await pipelineOf(project.id))[3];
  await env.DB.prepare("INSERT OR IGNORE INTO model_configs (id, name, provider, model_id, pricing_kind, created_at) VALUES ('paid', 'Opus', 'anthropic', 'claude-opus-5-5', 'list', '2026-10-01')").run();
  const at = new Date().toISOString();
  const rows: [string, string, string | null][] = [
    ["a", "ok", null],
    ["b", "ok", null],
    ["c", "cut_off", null],
    ["d", "unparseable", null],
    ["e", "error", "unexpected_model"],
    ["f", "error", null],
  ];
  await env.DB.batch(
    rows.map(([id, status, kind]) =>
      env.DB.prepare("INSERT INTO llm_calls (id, stage_id, model_config_id, request_key, item, round, status, error_kind, input_tokens, cost_usd, started_at) VALUES (?, ?, 'paid', 'k', 'p1', 1, ?, ?, 100, 0.1, ?)").bind(id, layout.id, status, kind, at),
    ),
  );
  const costs = (await (await app.request("/api/costs", {}, env)).json()) as { points: [string, string, number, number, string][] };
  assert.deepEqual(
    costs.points.map(([, , , usd, outcome]) => [outcome, Math.round(usd * 100) / 100]).sort(),
    [["cut_off", 0.1], ["ok", 0.2], ["unexpected_model", 0.1], ["unexpected_stop", 0.1], ["unparseable", 0.1]],
  );
});

test("the costs: paid calls of unknown cost counted per stage, config and quarter of an hour", async () => {
  const project = await createdProject("unknown.pdf");
  const layout = (await pipelineOf(project.id))[3];
  await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO model_configs (id, name, provider, model_id, pricing_kind, created_at) VALUES ('paid', 'Opus', 'anthropic', 'claude-opus-5-5', 'list', '2026-10-01')"),
    env.DB.prepare("INSERT OR IGNORE INTO model_configs (id, name, provider, model_string, family, pricing_kind, created_at) VALUES ('free', 'Gemini (free)', 'ai-studio', 'gemini', 'gemini', 'free', '2026-10-01')"),
    env.DB.prepare("INSERT OR IGNORE INTO model_configs (id, name, provider, model_string, family, pricing_kind, created_at) VALUES ('unpriced', 'New Opus', 'anthropic', 'claude-opus-6', 'claude', 'unpriced', '2026-10-01')"),
    env.DB.prepare("INSERT INTO stages (id, created_in, step, status, in_recipe, created_at) VALUES ('lost-layout', ?, 'layout', 'failed', 1, '2026-10-01')").bind(project.id),
  ]);
  const quarter = Math.floor(Date.now() / 900_000) * 900_000;
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  const rows: [string, string, string, string, number | null, number | null, string][] = [
    // id, stage, config, status, input tokens, HTTP status, started
    ["no-connection", layout.id, "paid", "error", null, null, ago(60)],
    ["unreadable", layout.id, "paid", "error", null, 200, ago(60)],
    ["zombie", "lost-layout", "paid", "running", null, null, ago(DEAD_AGO)],
    ["waiting", layout.id, "paid", "running", null, null, ago(ALIVE_AGO)], // may still answer: left out
    ["refused", layout.id, "paid", "error", null, 529, ago(60)], // an HTTP error isn't billed: left out
    ["bad-key", layout.id, "paid", "error", null, null, ago(60)], // credentials failed before sending: left out
    ["answered", layout.id, "paid", "ok", 100, null, ago(60)], // known cost ($0 here, so that no point is made): left out
    ["free", layout.id, "free", "error", null, null, ago(60)], // free tier: left out
    ["unpriced", layout.id, "unpriced", "ok", 100, null, ago(60)], // tokens known, no price: counted
  ];
  await env.DB.batch(
    rows.map(([id, stage, config, status, tokens, http, startedAt]) =>
      env.DB.prepare("INSERT INTO llm_calls (id, stage_id, model_config_id, request_key, item, round, status, input_tokens, http_status, error_kind, cost_usd, started_at) VALUES (?, ?, ?, 'k', 'p1', 1, ?, ?, ?, ?, ?, ?)").bind(
        id, stage, config, status, tokens, http, id === "bad-key" ? "auth" : null, id === "answered" ? 0 : null, startedAt,
      ),
    ),
  );
  const costs = (await (await app.request("/api/costs", {}, env)).json()) as {
    points: unknown[];
    unknown: [string, string, number, number][];
    stages: { id: string }[];
    configs: { id: string }[];
  };
  const minutes = (t: number) => Math.round((quarter - t) / 900_000) * 15;
  const counted = costs.unknown.map(([stage, config, t, n]) => [stage, config, minutes(t), n]);
  const hourAgo = minutes(Math.floor((Date.now() - 3_600_000) / 900_000) * 900_000);
  const deadAgo = minutes(Math.floor((Date.now() - DEAD_AGO * 60_000) / 900_000) * 900_000);
  assert.deepEqual(
    counted.sort((a, b) => Number(b[2]) - Number(a[2]) || String(a[0]).localeCompare(String(b[0])) || String(a[1]).localeCompare(String(b[1]))),
    [["lost-layout", "paid", deadAgo, 1], [layout.id, "paid", hourAgo, 2], [layout.id, "unpriced", hourAgo, 1]].sort((a, b) => Number(b[2]) - Number(a[2]) || String(a[0]).localeCompare(String(b[0])) || String(a[1]).localeCompare(String(b[1]))),
  );
  // The stages and configs they refer to come along, although nothing was paid.
  assert.deepEqual(costs.points, []);
  assert.deepEqual(costs.stages.map((s) => s.id).sort(), [layout.id, "lost-layout"].sort());
  assert.deepEqual(costs.configs.map((m) => m.id).sort(), ["paid", "unpriced"]);
});

test("project stats: every project, deleted or finished, and the distinct pages of done rasterize stages per PDF", async () => {
  const done = await createdProject("done.pdf");
  const again = await createdProject("again.pdf", "done.pdf"); // the same PDF
  const gone = await createdProject("gone.pdf");
  const rasterize = (id: string) => env.DB.prepare("SELECT id FROM stages WHERE step = 'rasterize' AND created_in = ?").bind(id).first<{ id: string }>();
  const setPages = async (id: string, pages: string, status = "done") =>
    env.DB.prepare("UPDATE stages SET status = ?, config_json = ? WHERE id = ?").bind(status, JSON.stringify({ pages, dpi: 300 }), (await rasterize(id))!.id).run();
  await env.DB.prepare("UPDATE stages SET status = 'done' WHERE id IN (SELECT stage_id FROM pipeline_entries WHERE project_id = ?)").bind(done.id).run();
  await setPages(done.id, "1-3");
  await setPages(again.id, "3-4"); // page 3 counts once
  await setPages(gone.id, "1-2", "failed"); // not done: not counted
  // A replaced rasterize of the first project, on other pages, counts too.
  await env.DB.prepare("INSERT INTO stages (id, created_in, step, status, config_json, in_recipe, created_at) VALUES ('old-rasterize', ?, 'rasterize', 'done', '{\"pages\":\"7\"}', 1, '2026-10-01')").bind(done.id).run();
  await env.DB.prepare("UPDATE projects SET deleted_at = '2026-10-28T00:00:00.000Z' WHERE id = ?").bind(gone.id).run();
  const stats = (await (await app.request("/api/project-stats", {}, env)).json()) as {
    projects: { id: string; createdAt: string; deleted: boolean; finished: boolean }[];
    pagesProcessed: number;
  };
  assert.deepEqual(
    stats.projects.map((p) => [p.id, p.deleted, p.finished]),
    [[done.id, false, true], [again.id, false, false], [gone.id, true, false]],
  );
  assert.equal(stats.pagesProcessed, 5); // 1, 2, 3, 4 and 7 of one PDF
});

// The code review's F17: the outcome the statistics' SQL gives a call row (`OUTCOME`) is always one of core's `OUTCOMES`,
// which the web labels (outcomes.test.ts), and every one of them can come out of it.
test("the outcomes: a call row of every status and error kind, and a served one, gives one of the listed outcomes", async () => {
  const project = await createdProject("outcomes.pdf");
  const layout = (await pipelineOf(project.id))[3];
  const rows: [string, string | null][] = [
    ...["running", "ok", "unparseable", "refused", "cut_off"].map((status) => [status, null] as [string, string | null]),
    ["error", null],
    ...CALL_ERROR_KINDS.map((kind) => ["error", kind] as [string, string | null]),
  ];
  await env.DB.batch([
    ...rows.map(([status, kind], i) =>
      env.DB.prepare("INSERT INTO llm_calls (id, stage_id, model_config_id, request_key, item, round, status, error_kind, started_at) VALUES (?, ?, 'fake-model', 'k', 'p1', 1, ?, ?, '2026-10-01T00:00:00.000Z')").bind(`outcome-${i}`, layout.id, status, kind),
    ),
    env.DB.prepare("INSERT INTO llm_calls (id, stage_id, model_config_id, request_key, item, round, status, served_from, started_at) VALUES ('outcome-served', ?, 'fake-model', 'k', 'p1', 1, 'ok', 'outcome-1', '2026-10-01T00:00:00.000Z')").bind(layout.id),
  ]);
  const { results } = await env.DB.prepare(`SELECT DISTINCT ${OUTCOME} AS outcome FROM llm_calls c WHERE c.id LIKE 'outcome-%'`).all<{ outcome: string }>();
  assert.deepEqual(results.map((r) => r.outcome).sort(), [...OUTCOMES].sort());
});

test("failures: every call per config, quarter of an hour and reason; the shipped fake and fresh running calls left out", async () => {
  const project = await createdProject("failures.pdf");
  const layout = (await pipelineOf(project.id))[3];
  await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO model_configs (id, name, provider, model_id, pricing_kind, created_at) VALUES ('paid', 'Opus', 'anthropic', 'claude-opus-5-5', 'list', '2026-10-01')"),
    env.DB.prepare("INSERT OR IGNORE INTO model_configs (id, name, provider, model_string, family, pricing_kind, created_at) VALUES ('try', 'Try', 'fake', 'fake-error', 'fake', 'free', '2026-10-01')"),
  ]);
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  const quarter = (minutes: number) => Math.floor((Date.now() - minutes * 60_000) / 900_000) * 900_000;
  const rows: [string, string, string, string | null, string][] = [
    ["a", "paid", "ok", null, ago(60)],
    ["b", "paid", "ok", null, ago(60)],
    ["c", "paid", "error", "overloaded", ago(60)],
    ["d", "paid", "error", null, ago(60)], // an unexpected stop
    ["e", "paid", "cut_off", null, ago(60)],
    ["f", "paid", "running", null, ago(DEAD_AGO)], // interrupted
    ["g", "paid", "running", null, ago(ALIVE_AGO)], // may still answer: left out
    ["h", "try", "error", "server", ago(60)], // the shipped fake: left out
  ];
  await env.DB.batch(
    rows.map(([id, config, status, kind, at]) =>
      env.DB.prepare("INSERT INTO llm_calls (id, stage_id, model_config_id, request_key, item, round, status, error_kind, started_at) VALUES (?, ?, ?, 'k', 'p1', 1, ?, ?, ?)").bind(id, layout.id, config, status, kind, at),
    ),
  );
  const failures = (await (await app.request("/api/failures", {}, env)).json()) as {
    points: [string, number, string, number][];
    configs: { id: string; name: string | null }[];
  };
  assert.deepEqual(
    failures.points.map(([config, t, reason, n]) => [config, t, reason, n]).sort(),
    [
      ["paid", quarter(DEAD_AGO), "interrupted", 1],
      ["paid", quarter(60), "cut_off", 1],
      ["paid", quarter(60), "ok", 2],
      ["paid", quarter(60), "overloaded", 1],
      ["paid", quarter(60), "unexpected_stop", 1],
    ].sort(),
  );
  assert.deepEqual(failures.configs.map((m) => m.id), ["paid"]);
});

test("run times: finished projects only, their stages that started with items of each kind, and the timed items", async () => {
  const done = await createdProject("timed.pdf");
  const open = await createdProject("open.pdf");
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE stages SET status = 'done', started_at = '2026-10-20T09:00:00.000Z', finished_at = '2026-10-20T10:00:00.000Z' WHERE id IN (SELECT stage_id FROM pipeline_entries WHERE project_id = ?)",
    ).bind(done.id),
    // A manual stage, timed by its active quarters; a planned one that never started, left out.
    env.DB.prepare(
      "INSERT INTO stages (id, created_in, step, status, page_count, in_recipe, created_at, started_at, finished_at) VALUES ('fix', ?, 'fix_layout', 'done', 2, 0, '2026-10-20T09:10:00.000Z', '2026-10-20T09:10:00.000Z', '2026-10-20T09:40:00.000Z')",
    ).bind(done.id),
    env.DB.prepare("INSERT INTO stages (id, created_in, step, status, in_recipe, created_at) VALUES ('never', ?, 'review', 'planned', 0, '2026-10-20')").bind(done.id),
    // Saved in two quarters with one empty quarter between them: three active quarters.
    env.DB.prepare("INSERT INTO manual_saves (stage_id, quarter, saves) VALUES ('fix', 0, 4), ('fix', 1800000, 1)"),
    env.DB.prepare("UPDATE stages SET config_json = '{\"pages\":\"1-2\"}', page_count = 2 WHERE step = 'rasterize' AND created_in = ?").bind(done.id),
  ]);
  const extract = (await pipelineOf(done.id)).find((s) => s.step === "extract")!;
  await env.DB.prepare("UPDATE stages SET page_count = 2 WHERE id = ?").bind(extract.id).run();
  const output = (item: string, type: string, timing: number[] | null) =>
    env.DB.prepare(
      "INSERT INTO outputs (id, stage_id, item, type, content_sha256, created_at, duration_ms, calls, calls_cached, images, images_cached) VALUES (?, ?, ?, ?, 'x', '2026-10-20', ?, ?, ?, ?, ?)",
    ).bind(crypto.randomUUID(), extract.id, item, type, ...(timing ?? [null, null, null, null, null]));
  await env.DB.batch([
    output("p1/s1", "extraction", [3000, 1, 0, 12, 6]),
    output("p1/s2", "extraction", [10, 1, 1, 0, 0]), // served from the record
    output("p2/s1", "extraction", null), // recorded before timings
    output("", "score_checks", [16, 0, 0, 0, 0]),
  ]);
  const data = (await (await app.request("/api/run-times", {}, env)).json()) as {
    recipe: string[];
    projects: { id: string; finishedAt: string; pages: number[]; pipeline: string[] }[];
    stages: { id: string; step: string; projectId: string; done: boolean; pageCount: number; items: { whole: number; page: number; system: number } }[];
    items: [string, string, number, number, number, number, number][];
  };
  assert.deepEqual(data.projects.map((p) => [p.id, p.finishedAt, p.pages]), [[done.id, "2026-10-20T10:00:00.000Z", [1, 2]]]);
  assert.deepEqual(data.recipe, ["rasterize", "skew_analysis", "layout", "analyze", "extract", "review", "apply_review", "build_mei", "engrave"]);
  assert.ok(!data.stages.some((s) => s.projectId === open.id || s.step === "ingest"));
  assert.ok(!data.stages.some((s) => s.id === "never"));
  assert.ok(data.projects[0].pipeline.includes(extract.id) && !data.projects[0].pipeline.includes("fix"));
  const fix = data.stages.find((s) => s.id === "fix") as unknown as { manual: boolean; inRecipe: boolean; activeQuarters: number; replacesStageId: string | null };
  assert.deepEqual([fix.manual, fix.activeQuarters, fix.replacesStageId, fix.inRecipe], [true, 3, null, false]);
  const recipe = data.stages.find((s) => s.id === extract.id) as unknown as { inRecipe: boolean };
  assert.equal(recipe.inRecipe, true);
  // Sent no more (the code review's F19): nothing read them.
  assert.ok(data.stages.every((s) => !("kept" in s) && !("createdAt" in s) && !("finishedAt" in s)));
  const stage = data.stages.find((s) => s.id === extract.id)!;
  assert.deepEqual([stage.done, stage.pageCount, stage.items], [true, 2, { whole: 1, page: 0, system: 3 }]);
  assert.deepEqual(data.items.filter((i) => i[0] === extract.id).map((i) => i.slice(1)).sort(), [
    ["", 16, 0, 0, 0, 0],
    ["p1/s1", 3000, 1, 0, 12, 6],
    ["p1/s2", 10, 1, 1, 0, 0],
  ]);
});

test("activity: the quarters of an hour in which a call ran or anything was recorded, per project", async () => {
  const project = await createdProject("activity.pdf");
  const layout = (await pipelineOf(project.id))[3];
  await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO model_configs (id, name, provider, model_id, pricing_kind, created_at) VALUES ('paid', 'Opus', 'anthropic', 'claude-opus-5-5', 'list', '2026-10-01')"),
    env.DB.prepare("UPDATE projects SET created_at = '2026-10-20T08:01:00.000Z' WHERE id = ?").bind(project.id),
    env.DB.prepare("UPDATE stages SET started_at = '2026-10-20T10:05:00.000Z', heartbeat_at = '2026-10-20T12:00:00.000Z' WHERE id = ?").bind(layout.id),
    // A call over three quarters, and one that never ended: only where it started.
    env.DB.prepare("INSERT INTO llm_calls (id, stage_id, model_config_id, request_key, item, round, status, started_at, finished_at) VALUES ('a1', ?, 'paid', 'k', 'p1', 1, 'ok', '2026-10-20T10:05:00.000Z', '2026-10-20T10:40:00.000Z')").bind(layout.id),
    env.DB.prepare("INSERT INTO llm_calls (id, stage_id, model_config_id, request_key, item, round, status, started_at) VALUES ('a2', ?, 'paid', 'k', 'p1', 1, 'running', '2026-10-21T09:50:00.000Z')").bind(layout.id),
  ]);
  const response = await app.request("/api/activity", {}, env);
  const { quarters, projects } = (await response.json()) as { quarters: [string, number][]; projects: { id: string }[] };
  assert.deepEqual(projects.map((p) => p.id), [project.id]);
  assert.deepEqual(
    // (Ingest's start and end, when the test made the project, come later.)
    quarters.filter(([p, t]) => p === project.id && t < Date.parse("2026-10-22")).map(([, t]) => new Date(t).toISOString().slice(0, 16)),
    ["2026-10-20T08:00", "2026-10-20T10:00", "2026-10-20T10:15", "2026-10-20T10:30", "2026-10-20T12:00", "2026-10-21T09:45"],
  );
});

// Optimistic locking (docs/database.md, "Optimistic locking").

// An import in progress (docs/database.md, "Exporting and importing a project"; the owner, 2026-11-24): hidden from the
// lists, every statistics tab and the spending cap, and never served from the cache, until its last rows are in.
test("an unfinished import is hidden: lists, a PDF's lookup, every statistics tab, the spending cap, the caches", async () => {
  const at = new Date(Date.now() - 60_000).toISOString();
  const pdf = "e".repeat(64);
  await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO model_configs (id, name, provider, model_id, pricing_kind, created_at) VALUES ('paid-hidden', 'Paid while importing', 'fake', 'fake', 'list', ?)").bind(at),
    env.DB.prepare("INSERT INTO projects (id, name, pdf_sha256, pdf_filename, created_at, last_modified_at, last_opened_at, importing) VALUES ('half', 'Half', ?, 'half.pdf', ?, ?, ?, ?)").bind(pdf, at, at, at, "f".repeat(64)),
    env.DB.prepare("INSERT INTO stages (id, created_in, step, status, config_json, stage_key, created_at, started_at, finished_at) VALUES ('half-r', 'half', 'rasterize', 'done', '{\"pages\":\"1-3\"}', ?, ?, ?, ?)").bind(KEY, at, at, at),
    env.DB.prepare("INSERT INTO stages (id, created_in, step, status, created_at, started_at, finished_at) VALUES ('half-e', 'half', 'engrave', 'done', ?, ?, ?)").bind(at, at, at),
    env.DB.prepare("INSERT INTO pipeline_entries (project_id, position, stage_id) VALUES ('half', 1, 'half-r'), ('half', 2, 'half-e')"),
    env.DB.prepare("INSERT INTO outputs (id, stage_id, item, type, recipe_key, created_at, duration_ms) VALUES ('half-o', 'half-r', 'p1', 'page_image', ?, ?, 5)").bind(KEY, at),
    env.DB.prepare("INSERT INTO llm_calls (id, stage_id, model_config_id, request_key, item, round, status, response_sha256, cost_usd, started_at, finished_at) VALUES ('half-c', 'half-r', 'paid-hidden', 'rk', 'p1', 1, 'ok', ?, 0.5, ?, ?)").bind(KEY, at, at),
    env.DB.prepare("INSERT INTO llm_calls (id, stage_id, model_config_id, request_key, item, round, status, error_kind, http_status, cost_usd, started_at, finished_at) VALUES ('half-f', 'half-r', 'paid-hidden', 'rk2', 'p1', 1, 'error', 'server', NULL, NULL, ?, ?)").bind(at, at),
  ]);
  const get = async <T,>(path: string) => (await (await app.request(path, {}, env)).json()) as T;
  assert.deepEqual(await get<unknown[]>("/api/projects"), []);
  const lookup = await get<{ projects: unknown[]; newProjectName: string }>(`/api/pdfs/${pdf}?filename=Half.pdf`);
  assert.deepEqual(lookup.projects, []);
  assert.equal(lookup.newProjectName, "Half (1)"); // its name is taken while it imports
  const costs = await get<{ points: unknown[]; unknown: unknown[]; stages: unknown[]; projects: unknown[]; configs: unknown[]; spentLastDayUsd: number }>("/api/costs");
  assert.deepEqual([costs.points, costs.unknown, costs.stages, costs.projects, costs.configs, costs.spentLastDayUsd], [[], [], [], [], [], 0]);
  const stats = await get<{ projects: unknown[]; pagesProcessed: number }>("/api/project-stats");
  assert.deepEqual([stats.projects, stats.pagesProcessed], [[], 0]);
  const failures = await get<{ points: unknown[]; configs: unknown[] }>("/api/failures");
  assert.deepEqual([failures.points, failures.configs], [[], []]);
  assert.deepEqual((await get<{ projects: unknown[] }>("/api/run-times")).projects, []);
  const activity = await get<{ quarters: unknown[]; projects: unknown[] }>("/api/activity");
  assert.deepEqual([activity.quarters, activity.projects], [[], []]);
  // The stage cache: a stage of another project with the same key runs, rather than being served the import's.
  const project = await createdProject("other.pdf");
  const { response } = await startRasterize(project.id, KEY);
  assert.equal(((await response.json()) as { reused: boolean }).reused, false);
  // Once the import is finished, it all shows.
  await env.DB.prepare("UPDATE projects SET importing = NULL WHERE id = 'half'").run();
  assert.equal((await get<unknown[]>("/api/projects")).length, 2);
  assert.equal((await get<{ spentLastDayUsd: number }>("/api/costs")).spentLastDayUsd, 0.5);
  assert.equal((await get<{ projects: unknown[] }>("/api/run-times")).projects.length, 1);
});

async function versionOf(projectId: string): Promise<string> {
  return (await app.request(`/api/projects/${projectId}/pipeline`, {}, env)).headers.get("X-Project-Version")!;
}

function withVersion(projectId: string, stageId: string, action: string, version: string, body?: unknown, method = "POST") {
  return app.request(
    `/api/projects/${projectId}/stages/${stageId}/${action}`,
    {
      method,
      headers: { "Content-Type": "application/json", "X-Project-Version": version },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    env,
  );
}

test("every route that changes something about a project declares its lock class where it is registered", () => {
  // What each does to the version (docs/database.md, "Optimistic locking"): a person's change is checked and raised, the
  // run's changes of the pipeline only raised, the rest neither; a manual stage's saves and Finish are a person's.
  const expected: Record<string, unknown> = {
    "DELETE /api/projects/:id": "none",
    "PATCH /api/projects/:id": "checked",
    "POST /api/projects/:id/opened": "none",
    "POST /api/projects/:id/issue-numbers": "none",
    "PUT /api/projects/:pid/stages/:sid/config": "checked",
    "POST /api/projects/:pid/stages/:sid/start": "raised",
    "POST /api/projects/:pid/stages/:sid/outputs": { wip: "checked", otherwise: null },
    "POST /api/projects/:pid/stages/:sid/heartbeat": "none",
    "POST /api/projects/:pid/stages/:sid/finish": { wip: "checked", otherwise: "raised" },
    "POST /api/projects/:pid/stages/:sid/fail": "raised",
    "POST /api/projects/:pid/stages/:sid/release": "raised",
    "POST /api/projects/:pid/stages/:sid/stop": "checked",
    "POST /api/projects/:pid/stages/:sid/fix": "checked",
    "POST /api/projects/:pid/stages/:sid/edit": "checked",
    "POST /api/projects/:pid/stages/:sid/resolve": "raised",
    "POST /api/projects/:pid/stages/:sid/review": "checked",
    "POST /api/projects/:pid/stages/:sid/human-review": "checked",
    "POST /api/projects/:pid/stages/:sid/drop": "checked",
    "DELETE /api/projects/:pid/dropped/:id": "checked",
    "POST /api/projects/:pid/stages/:sid/llm-calls/:callId/unusable": "none",
    "POST /api/projects/:pid/stages/:sid/llm": "none",
    "POST /api/projects/:id/import/rows": "none",
    "POST /api/projects/:id/import/finish": "none",
  };
  // Every route under a project but a GET (which changes nothing), with the class its lock middleware declares.
  const declared: Record<string, unknown> = {};
  for (const route of app.routes) {
    if (route.method === "ALL" || route.method === "GET" || !route.path.startsWith("/api/projects/:")) continue;
    const name = `${route.method} ${route.path}`;
    const lock = lockOf(route.handler);
    if (lock !== undefined) declared[name] = lock;
    else if (!(name in declared)) declared[name] = undefined; // the handler; its lock comes before it, if it has one
  }
  assert.deepEqual(declared, expected);
});

// Found 2026-11-17 (the code review, A11): the version was checked, then raised after the change, in separate statements,
// so two changes made at once on the same version both passed.
test("two people's changes at once on the same version: one is made, the other refused", async () => {
  const project = await createdProject("sonata.pdf");
  const [, rasterize] = await pipelineOf(project.id);
  const v0 = await versionOf(project.id);
  const change = (pages: string) => withVersion(project.id, rasterize.id, "config", v0, { config: { pages } }, "PUT");
  const answers = await Promise.all([change("1"), change("2"), change("3")]);
  assert.deepEqual(answers.map((r) => r.status).sort(), [200, 409, 409]);
  assert.equal(Number(await versionOf(project.id)), Number(v0) + 1);
  // A refused change gives back the version it claimed: the next change on the new version is made.
  const v1 = answers.find((r) => r.status === 200)!.headers.get("X-Project-Version")!;
  const ingest = (await pipelineOf(project.id))[0];
  assert.equal((await withVersion(project.id, ingest.id, "config", v1, { config: {} }, "PUT")).status, 409); // Ingest has no config
  assert.equal(await versionOf(project.id), v1);
  assert.equal((await withVersion(project.id, rasterize.id, "config", v1, { config: { pages: "4" } }, "PUT")).status, 200);
});

test("a person's change is refused when the project changed since the browser read it; a run's own requests aren't checked", async () => {
  const { project, skew } = await analyzedProject("versions.pdf");
  const v0 = await versionOf(project.id);
  const layout = (await pipelineOf(project.id))[3];

  // Another device changes the config: the version goes up, and says so.
  const first = await withVersion(project.id, layout.id, "config", v0, { config: { rounds: 2 } }, "PUT");
  assert.equal(first.status, 200);
  const v1 = first.headers.get("X-Project-Version")!;
  assert.equal(Number(v1), Number(v0) + 1);

  // This device, still on v0, is refused, and told the current version; nothing changes.
  const stale = await withVersion(project.id, layout.id, "config", v0, { config: { rounds: 3 } }, "PUT");
  assert.equal(stale.status, 409);
  assert.equal(((await stale.json()) as { code: string }).code, "stale_version");
  assert.equal(stale.headers.get("X-Project-Version"), v1);
  assert.equal(((await pipelineOf(project.id))[3].config as { rounds: number }).rounds, 2);

  // Without the header, nothing is checked (scripts, tests).
  assert.equal((await call(project.id, layout.id, "config", { config: { rounds: 3 } }, "PUT")).status, 200);

  // A manual stage: adding it, its saves and its Finish are a person's: checked and raised.
  let v = await versionOf(project.id);
  const added = await withVersion(project.id, skew.id, "fix", v, { step: "fix_skew", stepVersion: 1, pageCount: 2, inputIds: [] });
  assert.equal(added.status, 200);
  const { stageId: fix } = (await added.json()) as { stageId: string };
  v = added.headers.get("X-Project-Version")!;
  const sha = await putContent('{"lines":[]}');
  const saved = await withVersion(project.id, fix, "outputs", v, { outputs: [{ item: "p1", type: "lines", contentSha256: sha }] });
  assert.equal(saved.status, 200);
  assert.equal((await withVersion(project.id, fix, "outputs", v, { outputs: [{ item: "p2", type: "lines", contentSha256: sha }] })).status, 409); // the other device's save
  v = saved.headers.get("X-Project-Version")!;
  assert.equal((await withVersion(project.id, fix, "finish", v, { status: "done" })).status, 204);

  // A run's start and end raise the version without checking it (whatever version they carry), so a page that hasn't
  // seen them can't change the pipeline on an old view; its outputs neither check nor raise it.
  const next = (await pipelineOf(project.id)).find((s) => s.status === "planned")!;
  v = await versionOf(project.id);
  const started = await withVersion(project.id, next.id, "start", "0", { stepVersion: 1, config: { modelConfigId: "fake-model" }, modelConfigId: "fake-model", stageKey: RECIPE_KEY(9), pageCount: 2, inputIds: [] });
  assert.equal(started.status, 200);
  const { runId } = (await started.json()) as { runId: string };
  assert.equal(Number(await versionOf(project.id)), Number(v) + 1);
  v = await versionOf(project.id);
  assert.equal((await withVersion(project.id, next.id, "outputs", "0", { outputs: [{ item: "p1", type: "layout", contentSha256: sha }], runId })).status, 200);
  assert.equal(await versionOf(project.id), v);
  assert.equal((await withVersion(project.id, next.id, "finish", "0", { status: "done", runId })).status, 204);
  assert.equal(Number(await versionOf(project.id)), Number(v) + 1);
  v = await versionOf(project.id);

  // Renaming and the run mode, on the project itself.
  const rename = (version: string, name: string) =>
    app.request(`/api/projects/${project.id}`, { method: "PATCH", headers: { "Content-Type": "application/json", "X-Project-Version": version }, body: JSON.stringify({ name }) }, env);
  assert.equal((await rename(String(Number(v) - 1), "Elsewhere")).status, 409);
  const renamed = await rename(v, "Here");
  assert.equal(renamed.status, 200);
  assert.equal(renamed.headers.get("X-Project-Version"), String(Number(v) + 1));
});

test("deleting a project: a call another project's live output names stays alive and serving the cache, until that project goes too", async () => {
  // `a` made a call; `b` was served it from the cache: an output of `b` names it.
  const a = await createdProject("calls-a.pdf");
  const aSkew = (await pipelineOf(a.id))[2];
  const b = await createdProject("calls-b.pdf");
  const bSkew = (await pipelineOf(b.id))[2];
  await env.DB.prepare(
    "INSERT INTO llm_calls (id, stage_id, model_config_id, request_key, item, round, status, started_at) SELECT 'call-shared', ?, id, 'k-shared', 'p1', 1, 'ok', '2026-10-01' FROM model_configs LIMIT 1",
  )
    .bind(aSkew.id)
    .run();
  await call(b.id, bSkew.id, "start", { stepVersion: 1, config: {}, stageKey: RECIPE_KEY(7), pageCount: 1, inputIds: [] });
  await call(b.id, bSkew.id, "outputs", { outputs: [{ item: "p1", type: "skew", contentSha256: await putContent("skew of b"), callId: "call-shared" }] });
  await call(b.id, bSkew.id, "finish", { status: "done" });

  const callMarked = async () => (await env.DB.prepare("SELECT deleted_at FROM llm_calls WHERE id = 'call-shared'").first<{ deleted_at: string | null }>())?.deleted_at;
  assert.equal((await deleteProject(a.id)).status, 200);
  assert.equal(await callMarked(), null); // `b` still uses it: alive, and the cache still finds it
  assert.equal((await deleteProject(b.id)).status, 200);
  assert.ok(await callMarked()); // nothing alive uses it any more
});

// Exporting and importing a project (docs/database.md, "Exporting and importing a project").

type ExportJson = Record<string, unknown> & { project: Record<string, unknown>; stages: Record<string, unknown>[]; llm_calls: Record<string, unknown>[]; model_configs: Record<string, unknown>[]; content: string[]; pipeline: Record<string, unknown>[] };

const exportOf = async (id: string) => json<ExportJson>(await app.request(`/api/projects/${id}/export`, {}, env));
// An import as the browser makes it (docs/database.md, "Exporting and importing a project"): the head, then the rows
// in chunks, then the end; the content uploaded beforehand by the test. The first refusal, or the end's answer.
const postJson = (path: string, body: unknown) => app.request(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, env);
async function importOf(data: ExportJson, options: { chunks?: number } = {}): Promise<Response> {
  const head = await postJson("/api/projects/import", importHead(data as ProjectExport, await sha256Hex(new TextEncoder().encode(JSON.stringify(data)))));
  if (!head.ok) return head;
  const { id } = (await head.clone().json()) as { id: string };
  for (const chunk of importChunks(data as ProjectExport).slice(0, options.chunks)) {
    const sent = await postJson(`/api/projects/${id}/import/rows`, chunk);
    if (!sent.ok) return sent;
  }
  if (options.chunks !== undefined) return head;
  return postJson(`/api/projects/${id}/import/finish`, {});
}
const count = async (sql: string, ...values: unknown[]) => (await env.DB.prepare(sql).bind(...values).first<{ n: number }>())!.n;

// A project whose skew stage has a call (with a request and a response in R2) and an output naming it.
async function projectWithACall(filename: string) {
  await env.DB.prepare("INSERT OR IGNORE INTO model_configs (id, name, provider, model_id, secrets_json, pricing_kind, created_at) VALUES ('paid', 'Opus', 'anthropic', 'claude-opus-5-5', '{\"apiKey\":\"K\"}', 'list', '2026-10-01')").run();
  const p = await createdProject(filename);
  const { rasterize } = await startRasterize(p.id, RECIPE_KEY(4));
  await call(p.id, rasterize.id, "outputs", { outputs: [{ item: "p1", type: "page_image", recipeKey: RECIPE_KEY(1) }] });
  await call(p.id, rasterize.id, "finish", { status: "done" });
  const skew = (await pipelineOf(p.id))[2];
  await call(p.id, skew.id, "start", { stepVersion: 1, config: {}, stageKey: RECIPE_KEY(5), pageCount: 1, inputIds: [] });
  const request = await putContent(`request of ${filename}`);
  const response = await putContent(`response of ${filename}`);
  await env.DB.prepare(
    "INSERT INTO llm_calls (id, stage_id, model_config_id, request_key, request_sha256, response_sha256, item, round, status, cost_usd, started_at) VALUES (?, ?, 'paid', ?, ?, ?, 'p1', 1, 'ok', 0.5, '2026-10-01T10:00:00.000Z')",
  )
    .bind(`call-${filename}`, skew.id, `key-${filename}`, request, response)
    .run();
  const answer = await putContent(`skew of ${filename}`);
  await call(p.id, skew.id, "outputs", { outputs: [{ item: "p1", type: "skew", contentSha256: answer, callId: `call-${filename}` }] });
  await call(p.id, skew.id, "finish", { status: "done" });
  return { project: p, rasterize, skew, content: [request, response, answer] };
}

// What a stage read (docs/database.md, "What a stage read"): the outputs of `review` and `apply_review` read the whole
// score, their stage's list, which `stage_inputs` holds; they record no inputs of their own, whatever a client sends,
// and neither an export nor an import of an older file that has them gives them any (the owner, 2026-12-03).
test("review and apply_review outputs record no inputs of their own: their stage's are in stage_inputs", async () => {
  const project = await createdProject("inputs-on-stage.pdf");
  const run = async (index: number) => {
    const stages = await pipelineOf(project.id);
    const stage = stages[index];
    const inputIds = stages[index - 1].outputs.map((o) => o.id as string);
    const config = (stage.config as Record<string, unknown> | null) ?? {};
    assert.equal((await call(project.id, stage.id, "start", { stepVersion: 1, config, stageKey: crypto.randomUUID().replace(/-/g, "").repeat(2), pageCount: 1, inputIds })).status, 200);
    const outputs = await Promise.all([1, 2].map(async (n) => ({ item: `p1/s${n}`, type: "x", contentSha256: await putContent(`stage ${index}, system ${n}`), inputIds })));
    assert.equal((await call(project.id, stage.id, "outputs", { outputs })).status, 200);
    assert.equal((await call(project.id, stage.id, "finish", { status: "done" })).status, 204);
    return stage;
  };
  for (let i = 1; i <= 5; i++) await run(i);
  const review = await run(6);
  const apply = await run(7);
  assert.deepEqual([review.step, apply.step], ["review", "apply_review"]);
  const ownInputs = (stageId: string) => count("SELECT COUNT(*) AS n FROM output_inputs oi JOIN outputs o ON o.id = oi.output_id WHERE o.stage_id = ?", stageId);
  const stageInputs = (stageId: string) => count("SELECT COUNT(*) AS n FROM stage_inputs WHERE stage_id = ?", stageId);
  const extract = (await pipelineOf(project.id))[5];
  assert.equal(await ownInputs(extract.id), 4); // every other step: each output's own
  for (const stage of [review, apply]) {
    assert.equal(await ownInputs(stage.id), 0);
    assert.equal(await stageInputs(stage.id), 2);
  }

  // A database from before: links of a review's outputs. The export leaves them out.
  const reviewOutput = (await pipelineOf(project.id))[6].outputs[0].id as string;
  const extractOutput = extract.outputs[0].id as string;
  await env.DB.prepare("INSERT INTO output_inputs (output_id, input_id) VALUES (?, ?)").bind(reviewOutput, extractOutput).run();
  const data = await exportOf(project.id);
  const links = data.output_inputs as { output_id: string; input_id: string }[];
  assert.ok(links.length > 0);
  assert.ok(!links.some((l) => l.output_id === reviewOutput));
  assert.equal(await stageInputs(review.id), 2);

  // A file from before, with such a link: imported without it, its stage's inputs with it.
  links.push({ output_id: reviewOutput, input_id: extractOutput });
  assert.equal((await deleteProject(project.id)).status, 200);
  const imported = await importOf(data);
  assert.equal(imported.status, 201, await imported.clone().text());
  const copied = await pipelineOf(((await imported.json()) as { id: string }).id);
  assert.equal(await ownInputs(copied[6].id), 0);
  assert.equal(await stageInputs(copied[6].id), 2);
  assert.equal(await ownInputs(copied[5].id), 4);
});

test("export: the current pipeline's rows, the configs and content they use; refused while a stage runs", async () => {
  const { project, skew, content } = await projectWithACall("export.pdf");
  const data = await exportOf(project.id);
  assert.equal(data.format, EXPORT_FORMAT);
  assert.equal(data.project.name, "export");
  assert.deepEqual(data.pipeline.map((e) => e.position), (await pipelineOf(project.id)).map((_, i) => i + 1));
  assert.deepEqual(data.llm_calls.map((c) => [c.id, c.stage_id]), [["call-export.pdf", skew.id]]);
  assert.ok(data.model_configs.some((m) => m.id === "paid"));
  for (const sha of content) assert.ok(data.content.includes(sha));
  // A running stage: refused.
  const layout = (await pipelineOf(project.id))[3];
  await call(project.id, layout.id, "start", { stepVersion: 1, config: {}, stageKey: RECIPE_KEY(6), pageCount: 1, inputIds: [] });
  assert.equal((await app.request(`/api/projects/${project.id}/export`, {}, env)).status, 409);
});

test("import while the original lives: its done stages are the original's (nothing copied), the rest copied, nothing counted again", async () => {
  const { project, rasterize, skew } = await projectWithACall("live.pdf");
  const data = await exportOf(project.id);
  const calls = await count("SELECT COUNT(*) AS n FROM llm_calls");
  const configs = await count("SELECT COUNT(*) AS n FROM model_configs");
  const response = await importOf(data);
  assert.equal(response.status, 201);
  const imported = await json<{ id: string; name: string }>(response);
  assert.equal(imported.name, "live (1)"); // the name is taken: numbered
  const stages = await pipelineOf(imported.id);
  assert.equal(stages[1].id, rasterize.id);
  assert.equal(stages[2].id, skew.id);
  assert.notEqual(stages[3].id, (await pipelineOf(project.id))[3].id); // a planned stage: copied
  assert.equal(await count("SELECT COUNT(*) AS n FROM llm_calls"), calls);
  assert.equal(await count("SELECT COUNT(*) AS n FROM projects WHERE id = ? AND imported_at IS NOT NULL", imported.id), 1);
  // The same config was found by its values, not copied.
  assert.equal(await count("SELECT COUNT(*) AS n FROM model_configs"), configs);
});

// The code review's E9: an object no row names is an orphan, which a deletion elsewhere may collect at any time (its
// hour is long past for an old one). Reported present, an import would skip its upload and name content that is gone.
// So it counts as missing: uploaded again, which also makes it young, safe until the import's rows name it.
test("content/missing: an object no row names counts as missing; one a row names, as stored", async () => {
  const { content } = await projectWithACall("named.pdf");
  const orphan = await putContent("nothing names this");
  const never = await sha256Hex(pdfBytes("never stored"));
  const asked = [...content, orphan, never];
  const missing = await json<{ missing: string[] }>(await postJson("/api/content/missing", { sha256s: asked }));
  assert.deepEqual([...missing.missing].sort(), [orphan, never].sort());
  // A named object that isn't stored (removed by hand) is missing too.
  await env.STORE.delete(`content/${content[0]}`);
  assert.deepEqual((await json<{ missing: string[] }>(await postJson("/api/content/missing", { sha256s: content }))).missing, [content[0]]);
});

test("import after deleting the original: stages copied, the deleted call brought back to life where it was paid, not counted twice", async () => {
  const { project, content } = await projectWithACall("back.pdf");
  const data = await exportOf(project.id);
  assert.equal((await deleteProject(project.id)).status, 200);
  await collectOrphans(env, new Date(Date.now() + 60_000)); // its content gone from R2
  // What the browser does: the PDF and the missing content first.
  const missing = await json<{ missing: string[] }>(await app.request("/api/content/missing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sha256s: data.content }) }, env));
  assert.deepEqual([...missing.missing].sort(), [...content].sort());
  for (const sha of missing.missing) {
    const text = ["request", "response", "skew"].map((w) => `${w} of back.pdf`).find((t) => sha === content[["request", "response", "skew"].indexOf(t.split(" ")[0])])!;
    assert.equal((await app.request(`/api/content/${sha}`, { method: "PUT", body: pdfBytes(text) }, env)).status, 204);
  }
  const pdf = data.project.pdf_sha256 as string;
  assert.equal((await importOf(data)).status, 409); // the PDF isn't stored any more
  assert.equal((await app.request(`/api/pdfs/${pdf}`, { method: "PUT", body: pdfBytes("back.pdf") }, env)).status, 204);

  const calls = await count("SELECT COUNT(*) AS n FROM llm_calls");
  const imported = await json<{ id: string; name: string }>(await importOf(data));
  assert.equal(imported.name, "back"); // free again
  const stages = await pipelineOf(imported.id);
  const skewOutput = stages[2].outputs[0];
  const revived = await env.DB.prepare("SELECT deleted_at, imported_at, stage_id FROM llm_calls WHERE id = 'call-back.pdf'").first<Record<string, string | null>>();
  assert.equal(revived?.deleted_at, null);
  assert.ok(revived?.imported_at);
  // The imported stage has a row of its own, served from it, which its output names; nothing paid.
  assert.equal(await count("SELECT COUNT(*) AS n FROM llm_calls"), calls + 1);
  const served = await env.DB.prepare("SELECT id, served_from, cost_usd, input_tokens, item, round FROM llm_calls WHERE stage_id = ?").bind(stages[2].id).first<Record<string, unknown>>();
  assert.deepEqual([served?.served_from, served?.cost_usd, served?.input_tokens, served?.item, served?.round], ["call-back.pdf", 0, null, "p1", 1]);
  assert.equal(await count("SELECT COUNT(*) AS n FROM outputs WHERE stage_id = ? AND call_id = ?", stages[2].id, served?.id), 1);
  assert.equal(skewOutput.contentSha256, content[2]);
  // Its cost is still the deleted project's: the sum over all calls is what it was.
  assert.equal(await count("SELECT COUNT(*) AS n FROM llm_calls c JOIN stages s ON s.id = c.stage_id WHERE c.id = 'call-back.pdf' AND s.created_in = ?", project.id), 1);
});

test("import: a call found nowhere is a new row that counts, a config found nowhere is created (numbered); other formats refused", async () => {
  const { project } = await projectWithACall("new.pdf");
  const data = await exportOf(project.id);
  // As if from another instance: the stages' keys, the call's key and the config's effort unknown here.
  const other = structuredClone(data);
  for (const s of other.stages) if (s.stage_key) s.stage_key = "f".repeat(64);
  other.llm_calls[0].request_key = "unknown-here";
  const config = other.model_configs.find((m) => m.id === "paid")!;
  config.effort = "high";
  const imported = await json<{ id: string }>(await importOf(other));
  const added = await env.DB.prepare("SELECT stage_id, cost_usd, imported_at FROM llm_calls WHERE request_key = 'unknown-here'").first<Record<string, unknown>>();
  assert.equal(added?.cost_usd, 0.5);
  assert.ok(added?.imported_at);
  assert.equal(await count("SELECT COUNT(*) AS n FROM stages WHERE id = ? AND created_in = ?", added?.stage_id, imported.id), 1);
  const created = await env.DB.prepare("SELECT name FROM model_configs WHERE provider = 'anthropic' AND effort = 'high'").first<{ name: string }>();
  assert.equal(created?.name, "Opus (1)");

  const newer = await importOf({ ...data, format: EXPORT_FORMAT + 1 });
  assert.equal(newer.status, 400);
  assert.match((await json<{ error: string }>(newer)).error, /newer version of score3ly/);
  // An older one too (format 1: calls served from the record had no rows, and could have no place).
  const older = await importOf({ ...data, format: 1 });
  assert.equal(older.status, 400);
  assert.match((await json<{ error: string }>(older)).error, /export format \(1\) isn't one this version of score3ly reads/);
});

// The code review's E7 and C14: the import wrote the file's configs as they were. A config whose secrets can't be read
// broke the configs' list afterwards; a provider unknown here failed with the database's own text.
test("import: a model config the app can't store or read is refused before anything is made; its secrets stored canonical", async () => {
  const { project } = await projectWithACall("configs.pdf");
  const data = await exportOf(project.id);
  const projects = await count("SELECT COUNT(*) AS n FROM projects");
  const configs = await count("SELECT COUNT(*) AS n FROM model_configs");
  const refused = async (change: (config: Record<string, unknown>) => void, detail: RegExp) => {
    const other = structuredClone(data);
    const config = other.model_configs.find((m) => m.id === "paid")!;
    config.effort = "max"; // unknown here: it would be created
    change(config);
    const response = await importOf(other);
    assert.equal(response.status, 409);
    const body = await json<{ error: string }>(response);
    assert.match(body.error, /^The file can't be imported: its model config "Opus" can't be stored here\. Details: /);
    assert.match(body.error, detail);
    assert.equal(await count("SELECT COUNT(*) AS n FROM projects"), projects);
    assert.equal(await count("SELECT COUNT(*) AS n FROM model_configs"), configs);
  };
  await refused((c) => (c.secrets_json = "not json"), /'secrets_json'/);
  await refused((c) => (c.secrets_json = '{"apiKey":7}'), /'secrets_json'/);
  await refused((c) => (c.provider = "mistral"), /'provider' must be one of anthropic, /);
  await refused((c) => (c.effort = "huge"), /'effort'/);
  await refused((c) => (c.pricing_kind = "cheap"), /'pricing_kind'/);
  await refused((c) => (c.model_string = "x"), /'model_id' or 'model_string'/);
  assert.equal((await app.request("/api/model-configs", {}, env)).status, 200);

  // Secrets whose fields are in another order: stored canonical, as a create stores them.
  const other = structuredClone(data);
  const config = other.model_configs.find((m) => m.id === "paid")!;
  config.effort = "max";
  config.secrets_json = '{ "b": "B", "a": "A" }';
  assert.equal((await importOf(other)).status, 201);
  const stored = await env.DB.prepare(`SELECT secrets_json FROM model_configs WHERE secrets_json LIKE '%"B"%'`).first<{ secrets_json: string }>();
  assert.equal(stored?.secrets_json, '{"a":"A","b":"B"}');
});

// The code review's E7 (left by batch 14): a config of the same name made between the import's look and its insert
// failed the head's batch on the configs' unique names, a 500. The head looks again, as for a project's name.
test("import: a config name taken meanwhile is numbered again", async () => {
  const { project } = await projectWithACall("racing.pdf");
  const other = structuredClone(await exportOf(project.id));
  other.model_configs.find((m) => m.id === "paid")!.effort = "medium"; // unknown here: created, numbered
  const live = (await env.DB.prepare("SELECT name FROM model_configs WHERE deleted_at IS NULL").all<{ name: string }>()).results.map((r) => r.name);
  const wanted = firstFreeName("Opus", live);
  let armed = false;
  let raced = 0;
  const racing = {
    prepare: (query: string) => {
      if (query.startsWith("INSERT INTO projects") && raced === 0) armed = true;
      return env.DB.prepare(query);
    },
    batch: async (statements: D1PreparedStatement[]) => {
      if (armed && raced++ === 0) {
        await env.DB.prepare("INSERT INTO model_configs (id, name, provider, model_string, family, secrets_json, pricing_kind, created_at) VALUES ('racer', ?, 'fake', 'racer', 'fake', '{}', 'free', 'now')").bind(wanted).run();
      }
      return env.DB.batch(statements);
    },
  } as unknown as D1Database;
  const head = importHead(other as ProjectExport, "c".repeat(64));
  const result = await beginImport({ ...env, DB: racing }, head);
  assert.ok("id" in result);
  assert.equal(raced, 2);
  const made = await env.DB.prepare("SELECT name FROM model_configs WHERE effort = 'medium' AND provider = 'anthropic'").first<{ name: string }>();
  assert.equal(made?.name, firstFreeName("Opus", [...live, wanted]));
  assert.notEqual(made?.name, wanted);
});

// Places are required (the code review's E6, the owner's dec. 17): a file without them is refused, and a call that
// still has the placeholders of migration 0004 (one the one-time script, now removed, couldn't place) stays as it is
// but keeps its project from being exported.
test("a call's place: exported and imported; a file without places refused; a call left with the placeholders can't be exported", async () => {
  const { project, skew } = await projectWithACall("place.pdf");
  const data = await exportOf(project.id);
  assert.deepEqual([data.llm_calls[0].item, data.llm_calls[0].round], ["p1", 1]);

  // A file whose call has no place, or the placeholders: refused, nothing of its calls written.
  for (const change of [(c: Record<string, unknown>) => void (delete c.item, delete c.round), (c: Record<string, unknown>) => void ((c.item = "?"), (c.round = 0)), (c: Record<string, unknown>) => void (c.round = 0)]) {
    const placeless = structuredClone(data);
    change(placeless.llm_calls[0]);
    placeless.llm_calls[0].request_key = "placeless-here";
    for (const s of placeless.stages) if (s.stage_key) s.stage_key = "e".repeat(64);
    const refused = await importOf(placeless);
    assert.equal(refused.status, 409);
    assert.match((await json<{ error: string }>(refused)).error, /^The file can't be imported: the LLM call call-place\.pdf has no place/);
    assert.equal(await count("SELECT COUNT(*) AS n FROM llm_calls WHERE request_key = 'placeless-here'"), 0);
  }

  // The database refuses a call without its place, written or changed.
  await assert.rejects(env.DB.prepare("UPDATE llm_calls SET item = '?' WHERE id = 'call-place.pdf'").run(), /needs its place/);
  await assert.rejects(
    env.DB.prepare("INSERT INTO llm_calls (id, stage_id, model_config_id, request_key, status, started_at) VALUES ('no-place', ?, 'paid', 'k', 'ok', '2026-10-01')").bind(skew.id).run(),
    /needs its place/,
  );

  // A call recorded before migration 0004 and never placed (written here past the trigger, as such a database holds it):
  // read like any, but its project isn't exported.
  await env.DB.exec("DROP TRIGGER llm_calls_place_on_update");
  try {
    await env.DB.prepare("UPDATE llm_calls SET item = '?', round = 0 WHERE id = 'call-place.pdf'").run();
  } finally {
    await env.DB.exec(
      "CREATE TRIGGER llm_calls_place_on_update BEFORE UPDATE OF item, round ON llm_calls WHEN NEW.item = '?' OR NEW.round < 1 BEGIN SELECT RAISE(ABORT, 'an LLM call needs its place: an item and a round from 1');END;",
    );
  }
  const refused = await app.request(`/api/projects/${project.id}/export`, {}, env);
  assert.equal(refused.status, 409);
  const body = await json<{ error: string; code: string }>(refused);
  assert.equal(body.code, "unplaced_calls");
  assert.match(body.error, /^The project can't be exported: one of its LLM calls was recorded before calls had a place/);
  assert.equal((await pipelineOf(project.id))[2].status, "done");
});

test("import: a stage's config names the model config it was mapped to, as its column does", async () => {
  const { project } = await projectWithACall("mapped.pdf");
  const other = structuredClone(await exportOf(project.id));
  // As if from another instance: a planned layout stage naming a config that is unknown here (another effort).
  const layout = other.stages.find((s) => s.step === "layout")!;
  layout.model_config_id = "paid";
  layout.config_json = JSON.stringify({ modelConfigId: "paid" });
  other.model_configs.find((m) => m.id === "paid")!.effort = "max";
  const imported = await json<{ id: string }>(await importOf(other));
  const row = await env.DB.prepare("SELECT s.model_config_id, s.config_json FROM stages s JOIN pipeline_entries e ON e.stage_id = s.id WHERE e.project_id = ? AND s.step = 'layout'")
    .bind(imported.id)
    .first<{ model_config_id: string; config_json: string }>();
  assert.notEqual(row?.model_config_id, "paid");
  assert.equal(JSON.parse(row!.config_json).modelConfigId, row?.model_config_id);
});

// The owner's decisions on an unfinished import (2026-11-24): hidden until its last rows are in; at a retry of the same
// file, removed for good before anything else (not marked like a deleted project): what it created goes, what it only
// revived or matched is left as the usual deletion leaves it; then the retry imports as if the first attempt hadn't been.
test("an import that stopped midway is hidden, and removed for good by a retry of the same file, which imports it all once", async () => {
  const { project } = await projectWithACall("retry.pdf");
  const data = await exportOf(project.id);
  // As if from another instance: its stages unknown here, a second call found nowhere, its config with another effort.
  for (const s of data.stages) if (s.stage_key) s.stage_key = "d".repeat(64);
  data.llm_calls.push({ ...data.llm_calls[0], id: "call-new", request_key: "new-here", cost_usd: 0.25 });
  data.model_configs.find((m) => m.id === "paid")!.effort = "low";
  // The original deleted: its call is marked, and the import brings it back to life.
  assert.equal((await deleteProject(project.id)).status, 200);
  const deletedAt = (await env.DB.prepare("SELECT deleted_at FROM llm_calls WHERE id = 'call-retry.pdf'").first<{ deleted_at: string }>())!.deleted_at;
  assert.ok(deletedAt);
  const calls = await count("SELECT COUNT(*) AS n FROM llm_calls");
  const configs = await count("SELECT COUNT(*) AS n FROM model_configs");

  // The first attempt stops after its head and the calls.
  const first = await json<{ id: string; name: string }>(await importOf(data, { chunks: 1 }));
  assert.equal(first.name, "retry");
  assert.deepEqual(await json(await app.request("/api/projects", {}, env)), []);
  assert.equal(await count("SELECT COUNT(*) AS n FROM llm_calls WHERE deleted_at IS NULL"), 3); // the new one, the revived one and a row served from it
  assert.equal(await count("SELECT COUNT(*) AS n FROM model_configs"), configs + 1);
  assert.equal(await count("SELECT COUNT(*) AS n FROM stages WHERE created_in = ?", first.id) > 0, true);

  // The retry's head removes it first: nothing of it left, the revived call deleted again as it was, then a new start.
  const key = await sha256Hex(new TextEncoder().encode(JSON.stringify(data)));
  const head = await postJson("/api/projects/import", importHead(data as ProjectExport, key));
  assert.equal(head.status, 200);
  const second = await json<{ id: string; name: string }>(head);
  assert.notEqual(second.id, first.id);
  assert.equal(second.name, "retry"); // its name was freed
  for (const table of ["projects WHERE id", "stages WHERE created_in", "pipeline_entries WHERE project_id", "import_ids WHERE project_id"]) {
    assert.equal(await count(`SELECT COUNT(*) AS n FROM ${table} = ?`, first.id), 0, table);
  }
  assert.equal(await count("SELECT COUNT(*) AS n FROM llm_calls"), calls); // the first attempt's new call is gone
  assert.equal((await env.DB.prepare("SELECT deleted_at FROM llm_calls WHERE id = 'call-retry.pdf'").first<{ deleted_at: string }>())!.deleted_at, deletedAt);
  assert.equal((await postJson(`/api/projects/${first.id}/import/rows`, importChunks(data as ProjectExport)[0])).status, 409); // the old one can't go on
  for (const chunk of importChunks(data as ProjectExport)) assert.equal((await postJson(`/api/projects/${second.id}/import/rows`, chunk)).status, 204);
  assert.equal((await postJson(`/api/projects/${second.id}/import/finish`, {})).status, 201);

  // Each call once: the new one under the imported project, the revived one where it was paid, served to the import.
  assert.equal(await count("SELECT COUNT(*) AS n FROM llm_calls"), calls + 2);
  assert.equal(await count("SELECT COUNT(*) AS n FROM llm_calls c JOIN stages s ON s.id = c.stage_id WHERE c.served_from = 'call-retry.pdf' AND s.created_in = ?", second.id), 1);
  assert.equal(await count("SELECT COUNT(*) AS n FROM llm_calls c JOIN stages s ON s.id = c.stage_id WHERE c.request_key = 'new-here' AND s.created_in = ?", second.id), 1);
  assert.equal(await count("SELECT COUNT(*) AS n FROM model_configs"), configs + 1);
  assert.equal(await count("SELECT COUNT(*) AS n FROM import_ids"), 0);
  const costs = await json<{ projects: { id: string; costUsd: number }[] }>(await app.request("/api/costs", {}, env));
  assert.deepEqual(costs.projects.map((p) => [p.id, p.costUsd]).sort(), [[project.id, 0.5], [second.id, 0.25]].sort());
  assert.deepEqual((await json<{ id: string }[]>(await app.request("/api/projects", {}, env))).map((p) => p.id), [second.id]);
});

// "Free up storage" (the code review's dec. 18): what no row refers to, an hour old or more, and the imports abandoned a
// day ago or more (batch 11's proposal), removed at once, not only after a deletion.
test("free up storage: unreferenced objects an hour old and imports abandoned a day ago are removed, nothing else", async () => {
  const { project, content } = await projectWithACall("kept.pdf");
  const orphan = await putContent("an orphan to free");
  const data = await exportOf(project.id);
  await deleteProject(project.id);
  // An import that stopped after its first chunk, a day ago.
  for (const sha of content) await putContent(["request", "response", "skew"].map((w) => `${w} of kept.pdf`)[content.indexOf(sha)]);
  assert.equal((await app.request(`/api/pdfs/${data.project.pdf_sha256}`, { method: "PUT", body: pdfBytes("kept.pdf") }, env)).status, 204);
  assert.equal((await importOf(data, { chunks: 1 })).status, 200);
  const live = await createdProject("live.pdf");
  const inAnHour = new Date(Date.now() + 2 * 3600_000);

  // Within the day, the import stays; the orphan, uploaded "two hours ago", goes.
  const first = await freeUpStorage(env, inAnHour);
  assert.equal(first.imports, 0);
  assert.ok(first.objects >= 1 && first.bytes >= "an orphan to free".length);
  assert.equal(await env.STORE.head(`content/${orphan}`), null);
  assert.equal(await count("SELECT COUNT(*) AS n FROM projects WHERE importing IS NOT NULL"), 1);
  assert.ok(await env.STORE.head(`content/${content[0]}`)); // its calls name it

  // A day later the import is abandoned: removed, and what only it named collected; the live project's PDF stays.
  const later = await freeUpStorage(env, new Date(Date.now() + 25 * 3600_000));
  assert.equal(later.imports, 1);
  assert.equal(await count("SELECT COUNT(*) AS n FROM projects WHERE importing IS NOT NULL"), 0);
  assert.equal(await env.STORE.head(`content/${content[0]}`), null);
  assert.ok(await env.STORE.head(`pdfs/${live.pdfSha256}.pdf`));
  // The route answers what it removed (nothing old enough now).
  assert.deepEqual(await json(await postJson("/api/storage/free", {})), { objects: 0, bytes: 0, imports: 0 });
});

test("historical exports (fixtures/exports): those of this export format are imported, each with its whole pipeline; older ones refused", async () => {
  const { unzipSync } = await import("fflate");
  const dir = join(workerDir, "../../fixtures/exports");
  const files = readdirSync(dir).filter((f) => f.endsWith(".s3l"));
  assert.ok(files.some((f) => f.startsWith(`format-${EXPORT_FORMAT}-`)), "a file of the current format");
  for (const file of files) {
    const zip = unzipSync(new Uint8Array(readFileSync(join(dir, file))));
    const rows = JSON.parse(new TextDecoder().decode(zip["project.json"])) as ExportJson;
    if (rows.format !== EXPORT_FORMAT) {
      // No reader for older formats (decided 2026-11-17): refused, saying so.
      const refused = await importOf(rows);
      assert.equal(refused.status, 400, file);
      assert.match((await json<{ error: string }>(refused)).error, /isn't one this version of score3ly reads/, file);
      continue;
    }
    const pdf = rows.project.pdf_sha256 as string;
    assert.equal((await app.request(`/api/pdfs/${pdf}`, { method: "PUT", body: zip[`pdf/${pdf}.pdf`] as Uint8Array<ArrayBuffer> }, env)).status, 204, file);
    for (const sha of rows.content) assert.equal((await app.request(`/api/content/${sha}`, { method: "PUT", body: zip[`content/${sha}`] as Uint8Array<ArrayBuffer> }, env)).status, 204, file);
    const response = await importOf(rows);
    assert.equal(response.status, 201, `${file}: ${await response.clone().text()}`);
    const imported = await json<{ id: string }>(response);
    assert.deepEqual((await pipelineOf(imported.id)).map((s) => s.step), rows.stages.length ? rows.pipeline.map((e) => rows.stages.find((s) => s.id === e.stage_id)!.step) : [], file);
  }
});

// The error contract (docs/style.md, "Error texts"): whatever a route throws is answered like a refusal, as JSON with
// the code "internal", never as the framework's plain-text 500 (the code review's A1).
test("an error thrown inside a route is a JSON refusal with the code \"internal\"", async () => {
  const failing = { ...env, DB: { prepare: () => { throw new Error("D1_ERROR: no such table: projects"); }, batch: () => Promise.reject(new Error("D1_ERROR: no such table: projects")), exec: () => Promise.reject(new Error("D1_ERROR")) } } as unknown as Env;
  const response = await app.request("/api/projects", {}, failing);
  assert.equal(response.status, 500);
  assert.match(response.headers.get("Content-Type") ?? "", /application\/json/);
  const body = await json<{ error: string; code: string }>(response);
  assert.equal(body.code, "internal");
  assert.match(body.error, /D1_ERROR: no such table: projects/);
});

// Only bytes that don't match their hash are the request's fault (400); a store that fails otherwise (a full disk on the
// desktop, R2 unavailable) is the server's (500), and says what failed (the code review's E8).
test("storing content or a PDF that fails for another reason than its hash is a 500, not a mismatch", async () => {
  const full = { ...env, STORE: { ...env.STORE, put: () => Promise.reject(new Error("ENOSPC: no space left on device")), head: env.STORE.head.bind(env.STORE), get: env.STORE.get.bind(env.STORE) } } as unknown as Env;
  const bytes = pdfBytes("content on a full disk");
  const sha256 = await sha256Hex(bytes);
  const content = await app.request(`/api/content/${sha256}`, { method: "PUT", body: bytes }, full);
  assert.equal(content.status, 500);
  assert.match((await json<{ error: string }>(content)).error, /ENOSPC/);
  const imported = await app.request(`/api/pdfs/${sha256}`, { method: "PUT", body: bytes }, full);
  assert.equal(imported.status, 500);

  // A mismatch is still the request's fault, at both.
  const wrong = await sha256Hex(pdfBytes("other bytes"));
  assert.equal((await app.request(`/api/content/${wrong}`, { method: "PUT", body: bytes }, env)).status, 400);
  assert.equal((await app.request(`/api/pdfs/${wrong}`, { method: "PUT", body: bytes }, env)).status, 400);
});
