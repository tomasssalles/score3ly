# Dependency updates (all to newest that works)

Branch `claude/friendly-curie-wb7w4w`. Lockfile only through `npx npm@12.2.2`. Commit and push after each step.

- [ ] 1. Low-risk minor and patch updates (codemirror, react, @types/*, vite, plugin-react, wrangler, @napi-rs/canvas, pdfkit, svg2pdf.js, sharp)
- [ ] 2. Hono, @hono/node-server and the audit fixes (cross-spawn)
- [ ] 3. Playwright (and the ubuntu-latest task)
- [ ] 4. Electron and electron-builder (desktop build, server test)
- [ ] 5. Provider SDKs (@anthropic-ai/sdk, @anthropic-ai/bedrock-sdk, @google/genai); adapterRequests test unchanged
- [ ] 6. pdf.js and Verovio (snapshots, pixels, renderings)
- [ ] 7. Docs ("Dependencies held back", versions named in docs)
- [ ] 8. Final checks from scratch (npm ci, typecheck, test, replay, builds, Wrangler dry run)

## Notes
