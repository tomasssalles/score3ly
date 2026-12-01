# Dependency updates (all to newest that works)

Branch `claude/friendly-curie-wb7w4w`. Lockfile only through `npx npm@12.2.2`. Commit and push after each step.

- [x] 1. Low-risk minor and patch updates (codemirror, react, @types/*, vite, plugin-react, wrangler, @napi-rs/canvas, pdfkit, svg2pdf.js, sharp)
- [ ] 2. Hono, @hono/node-server and the audit fixes (cross-spawn)
- [ ] 3. Playwright (and the ubuntu-latest task)
- [ ] 4. Electron and electron-builder (desktop build, server test)
- [ ] 5. Provider SDKs (@anthropic-ai/sdk, @anthropic-ai/bedrock-sdk, @google/genai); adapterRequests test unchanged
- [ ] 6. pdf.js and Verovio (snapshots, pixels, renderings)
- [ ] 7. Docs ("Dependencies held back", versions named in docs)
- [ ] 8. Final checks from scratch (npm ci, typecheck, test, replay, builds, Wrangler dry run)

## Notes
- Step 1: ranges bumped to the newest (codemirror commands 6.11.2, view 6.44.2; react/react-dom 19.3.1; @types/react 19.3.3; @types/node 26.6.11; vite 8.4.0; @vitejs/plugin-react 6.3.0; wrangler 4.169.1; @napi-rs/canvas 1.2.1; pdfkit 0.21.0; svg2pdf.js 2.9.0; sharp 0.35.6). allowScripts: workerd's entry moved to the new version (`npm install-scripts approve workerd`). THIRD_PARTY_NOTICES regenerated. Web build: index chunk 683.6 kB before, 692.3 kB after (the overview's "452 kB + steps" was already out of date: one index chunk before this step too). pdf.js not in index (only its dynamic import).
