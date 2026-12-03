// What the maintenance scripts share (prune-output-inputs.ts, purge-project.ts; docs/database.md, "Maintenance
// scripts"): SQL on the deployed database (`--remote`) or a local one (`--local`, Wrangler's state of `npm run dev`, or
// the folder given with `--persist-to`), through Wrangler, and deleting in chunks within a budget of rows written.
//
// D1's free plan allows 100,000 rows written a day (from 00:00 UTC), and counts a deleted row once for the table and
// once for each index it is in. Past the limit, Cloudflare refuses every write until the day is over (its email to the
// owner, 2026-11-25), and charges nothing. So a script deletes in chunks until it is done or a chunk is refused, and
// says what is left: run it again on another day, as often as needed. Each chunk is one statement, so a refused one
// changes nothing, and the next run continues from where this one stopped. While the limit is reached the app can't
// write either (no runs, no saves): `--budget` stops a run earlier, at about that many rows written, to leave the rest
// of the day's writes to the app.

import { parseArgs } from "node:util";
import { DATABASE, deployConfigPath, localDevConfigPath, wrangler, writeDeployConfig, writeLocalDevConfig } from "./config.ts";

export type Target = { remote: true } | { remote: false; persistTo: string | undefined };

// The options every maintenance script takes, besides its own.
export const TARGET_OPTIONS = {
  remote: { type: "boolean" },
  local: { type: "boolean" },
  "persist-to": { type: "string" },
  budget: { type: "string" },
} as const;

// Rows deleted by one statement at most: well within D1's time for a query.
const CHUNK = 5_000;

export function parse<T extends Record<string, { type: "string" | "boolean" }>>(usage: string, own: T) {
  const { values } = parseArgs({ options: { ...TARGET_OPTIONS, ...own }, strict: true });
  const v = values as Record<string, string | boolean | undefined>;
  if (Boolean(v.remote) === Boolean(v.local)) throw new Error(`Say which database: --remote (the deployed one) or --local.\n${usage}`);
  if (v.remote && v["persist-to"]) throw new Error(`--persist-to is for --local only.\n${usage}`);
  const budget = v.budget === undefined ? Infinity : Number(v.budget);
  if (budget !== Infinity && (!Number.isInteger(budget) || budget <= 0)) throw new Error(`--budget takes a number of rows written, e.g. 50000.\n${usage}`);
  const target: Target = v.remote ? { remote: true } : { remote: false, persistTo: v["persist-to"] as string | undefined };
  if (target.remote) writeDeployConfig();
  else writeLocalDevConfig();
  return { target, budget: new Budget(budget), values: v };
}

type Result<T> = { results: T[]; meta: { changes?: number; rows_written?: number } };

// Runs SQL (one or more statements) and returns each statement's result. Throws with Wrangler's message where it fails.
export function sql<T = Record<string, unknown>>(target: Target, command: string): Result<T>[] {
  const where = target.remote ? ["--remote"] : ["--local", ...(target.persistTo ? ["--persist-to", target.persistTo] : [])];
  const run = wrangler(["d1", "execute", DATABASE, ...where, "--json", "--command", command], { config: target.remote ? deployConfigPath : localDevConfigPath });
  const json = run.out.slice(run.out.search(/[[{]/));
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error(`Wrangler's answer isn't JSON:\n${run.out}`);
  }
  if (!run.ok || !Array.isArray(parsed)) {
    const error = (parsed as { error?: { text?: string } })?.error?.text;
    throw new Error(`The SQL failed: ${error ?? run.out}\n${command}`);
  }
  return parsed as Result<T>[];
}

// A single number a query returns (its first column).
export function count(target: Target, query: string): number {
  const row = sql(target, query)[0].results[0];
  return Number(row ? Object.values(row)[0] : 0);
}

export class Budget {
  left: number;
  spent = 0;
  constructor(left: number) {
    this.left = left;
  }
  spend(rows: number) {
    this.left -= rows;
    this.spent += rows;
  }
}

// A table's rows written per row deleted or updated: the table, and each of its indexes (an estimate where the database
// doesn't say; Cloudflare's does).
const perRowCache = new Map<string, number>();
function perRow(target: Target, table: string): number {
  if (!perRowCache.has(table)) {
    perRowCache.set(table, 1 + count(target, `SELECT COUNT(*) FROM sqlite_master WHERE type = 'index' AND tbl_name = '${table}'`));
  }
  return perRowCache.get(table)!;
}

// Runs `change` on the rows of `table` that `select` (SQL selecting their rowids, without a LIMIT) picks, in chunks,
// until none is left, the budget is spent or the database refuses (D1's daily limit). `change` is "DELETE", or an
// UPDATE's SET clause ("SET x = NULL"), whose `select` must then no longer pick a row once it is changed. Returns how
// many rows it changed, whether it is done, and the refusal, if one stopped it.
export function inChunks(
  target: Target,
  budget: Budget,
  table: string,
  select: string,
  change: "DELETE" | `SET ${string}` = "DELETE",
): { changed: number; done: boolean; refused?: string } {
  const factor = perRow(target, table);
  let changed = 0;
  for (;;) {
    const n = Math.min(CHUNK, Math.floor(budget.left / factor));
    if (n <= 0) return { changed, done: false };
    const statement = change === "DELETE" ? `DELETE FROM ${table}` : `UPDATE ${table} ${change}`;
    let done: Result<unknown>, after: Result<{ n: number }>;
    try {
      [done, after] = sql<{ n: number }>(target, `${statement} WHERE rowid IN (${select} LIMIT ${n}); SELECT changes() AS n;`) as [Result<unknown>, Result<{ n: number }>];
    } catch (err) {
      return { changed, done: false, refused: (err as Error).message.split("\n")[0] };
    }
    const rows = Number(after.results[0]?.n ?? 0);
    changed += rows;
    budget.spend(done.meta.rows_written ?? rows * factor);
    if (rows < n) return { changed, done: true };
  }
}

// What a run that didn't finish says: why it stopped.
export function stoppedBy(refused: string | undefined): string {
  return refused
    ? `Stopped: the database refused a write (probably D1's daily limit of 100,000 rows written): ${refused}`
    : "Stopped: the budget given with --budget is spent.";
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

// Where Cloudflare's numbers are, to check what a run wrote.
export function budgetNote(target: Target, budget: Budget): string {
  const how = target.remote ? "as Cloudflare reported them" : "an estimate: one per row and per index";
  return `Rows written: ${budget.spent.toLocaleString("en-US")} (${how}).`;
}

export async function main(run: () => void | Promise<void>) {
  try {
    await run();
  } catch (err) {
    console.error((err as Error).message);
    process.exit(1);
  }
}
