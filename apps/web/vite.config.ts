import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { pdfjsAssets } from "@score3ly/core/pdfjs-assets";

// The app's version (root package.json) and the commit it was built from, shown on the About page.
// The commit is null where git isn't available; "dirty" means the build included uncommitted changes.
const version: string = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).version;

function git(command: string): string | null {
  try {
    return execSync(`git ${command}`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

const commit = git("rev-parse --short HEAD");
const dirty = commit !== null && git("status --porcelain") !== "";

export default defineConfig({
  plugins: [react(), pdfjsAssets()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_COMMIT__: JSON.stringify(commit),
    __APP_DIRTY__: JSON.stringify(dirty),
  },
  // Vite warns above 500 kB per chunk; pdf.js is one library in one chunk of 500.13 kB (since pdf.js 6.5), loaded only
  // when a PDF is first shown, so the limit sits just above it, and any other chunk growing past it still warns.
  build: { chunkSizeWarningLimit: 510 },
  // The workers are module workers; libxml2-wasm (meiCheckWorker.ts) needs a top-level await, which IIFE can't hold.
  worker: { format: "es" },
  server: {
    // Forward API calls to `wrangler dev` (see apps/worker); the screenshot script runs its own on another port.
    proxy: { "/api": process.env.SCORE3LY_API_URL ?? "http://localhost:8787" },
  },
});
