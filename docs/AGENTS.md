# AGENTS.md

Instructions for coding agents working in this Valaxy blog. This is a user site, not the Valaxy framework repository.

## Commands

Use Bun from the repository root; `docs/` is registered as a workspace (`bun run --filter multiwebmedia-docs ...`). Node.js `>=22.12.0` is required by Valaxy.

```bash
# from repository root
bun install
bun run dev:docs
bun run build:docs

# or from docs/
bun run dev
bun run build
bun run serve
bunx valaxy new your-post-slug
```

`bun run dev:docs` serves the site at the `Preview` address, usually `http://localhost:4859/`. `bun run build:docs` writes a static site to `docs/dist/`. `bun run serve` previews that output and does not rebuild it. Use `bunx valaxy ...` in place of `bunx valaxy ...` for lower-level Valaxy CLI commands below.

## Where to edit

Before editing an article, run `bunx valaxy inspect --capabilities --json`. With discovery v1, match the path in `inspect --collections --json` and check the field in `inspect --schema --json`. Patch the source directly, preserving custom fields, comments and other languages. Verify the diff and the preview path from `inspect --file <path> --json`.

- `pages/posts/` — Markdown posts. Frontmatter between `---` sets title, date, tags, and other metadata.
- `site.config.ts` — site title, author, description, and the production `url` (`defineSiteConfig`).
- `valaxy.config.ts` — theme and framework options (`defineValaxyConfig`). Yun's large home-page text is `themeConfig.banner.title`.
- `styles/`, `components/`, `layouts/`, and `locales/` — optional overrides. A file here replaces the theme file with the same name.

Replace `https://example.com/` in `site.config.ts` before publishing. The sitemap, RSS, and `llms.txt` use that address.

## Split articles

Keep the entry and frontmatter in `pages/`. Use `<!-- @include: @/snippets/intro.md -->` for reusable body content. Nested relative paths resolve from the declaring fragment. Read `dependencies` with `valaxy inspect --file pages/posts/guide.md --json` using the actual entry path. For diagnostics use `file` when present, otherwise the entry path. Locate references with `valaxy inspect --affected snippets/intro.md --json`. After editing a fragment or registered Vue component, run `valaxy check --affected <site-relative-path> --vue --json`. Check `ok`, `skipped` and each page’s diagnostics. Batch checks are read-only and may include private paths.

Before committing, run `bunx valaxy check --changed --vue --json` from the site root. Use `--base <commit>` for committed changes. Review `fallback`, `skipped` and `pages[].diagnostics`. For `vue-unknown-event` or `vue-unknown-slot`, compare `event` or `slot` with `inspect --component <name> --json` and check forwarding before editing.

Review all proposed edits with `bunx valaxy check --changed --fix-dry-run --json`. Read each page’s `fixPlan.edits` and `manualDiagnostics`. Apply reviewed changes one entry at a time with `--file <path> --vue --fix`. For a trusted running local site with Playwright and Chromium installed, rerun checks with `--runtime http://localhost:4859` using the actual origin. Review `runtimeUrls` and browser diagnostics. Test clicks and lazy content separately.

## Vue in posts

1. Run `bunx valaxy inspect --components --json` at the site root. Choose a file-based auto-import by `name`. Inspect its props, events, slots and article examples with `bunx valaxy inspect --component HelloValaxyCover --examples --json`, substituting the registered name. Check `from` for runtime behavior.
2. Embed a Vue tag for ordinary interactions. Use a fenced `demo` block containing only a PascalCase component name when the author wants to publish the entire Vue file. See [Vue in Markdown](https://valaxy.site/guide/markdown-vue).
3. Run `bunx valaxy check --vue --file pages/posts/hello-valaxy.md --json` with the actual article path. For `vue-prop-type`, compare `actual` with `expected`. Review each `fix` before adding `--fix` to apply literal bindings. Check the remaining diagnostics. Fix `demo-invalid` syntax or `demo-missing` references using the diagnostic line and hint. Supply missing required props inside a demo wrapper. Check warnings for intentional fallthrough attributes before editing. Recheck after editing.
4. Verify the interaction in the browser. For demos, check reset and source display too. Article checks do not execute components.

## AI-readable output

This project sets `llms.enable: true`. `bun run build` writes `dist/llms.txt`, `dist/llms-full.txt`, and raw post Markdown under `dist/`. Those files publish post Markdown with the site. Turn that off with `llms.enable: false` in `site.config.ts`.

MCP is off. The commented example in `valaxy.config.ts` points at https://valaxy.site/guide/work-with-ai#mcp. Leave it commented unless you want the local read-only dev server.

## Conventions

- Install dependencies from the repository root with bun (`bun install`); use `bun add` for docs packages.
- Use the `defineSiteConfig` and `defineValaxyConfig` helpers from `valaxy`.
- Check unfamiliar APIs against the installed package or https://valaxy.site/guide/getting-started.
- Keep docs content and config inside `docs/`. Do not edit `.valaxy/` generated files or change `node_modules`.
