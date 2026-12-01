# Dependency updates (all to newest that works)

Branch `claude/friendly-curie-wb7w4w`. Lockfile only through `npx npm@12.2.2`. Commit and push after each step.

- [x] 1. Low-risk minor and patch updates (codemirror, react, @types/*, vite, plugin-react, wrangler, @napi-rs/canvas, pdfkit, svg2pdf.js, sharp)
- [x] 2. Hono, @hono/node-server and the audit fixes (cross-spawn)
- [x] 3. Playwright (and the ubuntu-latest task)
- [x] 4. Electron and electron-builder (desktop build, server test)
- [ ] 5. Provider SDKs (@anthropic-ai/sdk, @anthropic-ai/bedrock-sdk, @google/genai); adapterRequests test unchanged
- [ ] 6. pdf.js and Verovio (snapshots, pixels, renderings)
- [ ] 7. Docs ("Dependencies held back", versions named in docs)
- [ ] 8. Final checks from scratch (npm ci, typecheck, test, replay, builds, Wrangler dry run)

## Notes
- Step 1: ranges bumped to the newest (codemirror commands 6.11.2, view 6.44.2; react/react-dom 19.3.1; @types/react 19.3.3; @types/node 26.6.11; vite 8.4.0; @vitejs/plugin-react 6.3.0; wrangler 4.169.1; @napi-rs/canvas 1.2.1; pdfkit 0.21.0; svg2pdf.js 2.9.0; sharp 0.35.6). allowScripts: workerd's entry moved to the new version (`npm install-scripts approve workerd`). THIRD_PARTY_NOTICES regenerated. Web build: index chunk 683.6 kB before, 692.3 kB after (the overview's "452 kB + steps" was already out of date: one index chunk before this step too). pdf.js not in index (only its dynamic import).
- Step 2: hono 4.13.23, @hono/node-server 2.1.11. cross-spawn: electron-builder's deps ask ^7.0.6 (builder-util) and ^7.0.1 (@malept/cross-spawn-promise), so `npm update cross-spawn` brought 7.1.2 without an override. `npm audit`: 0 vulnerabilities.
- Step 3: playwright 1.65.1 (its Chromium: Chrome for Testing 159, revision 1255; it lists ubuntu26.04-x64 for chromium). Here: `npx playwright install chromium` refused by the environment's network (cdn.playwright.dev not allowed); the replay ran "as before" with the pre-installed Chromium 158 (`CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`). The ubuntu-latest task: to confirm with a run of the workflow on GitHub.
- Step 4: electron 45.5.0 (exact, reason in desktop.md: Node 24.22.3, Chromium 156), electron-builder ^26.18.0 (the exact pin had no reason). Desktop build and tests (9) pass; Electron 45 run under Xvfb with Playwright's `_electron`: window "score3ly – cadenza", `/api/info` desktop, home rendered; `electron-builder --linux deb` packaged fine (release/ removed). Deprecations still from electron-builder 26.18.0 (its newest): inflight + glob@7 (@electron/asar 3.4.1, pinned exactly by app-builder-lib), rimraf@2 (electron-winstaller 5.4.0 pinned exactly; even 5.4.4 keeps temp → rimraf 2), boolean (@electron/get ^3 → global-agent 3). Overriding exact pins of electron-builder's packages isn't safe and simple: left.
