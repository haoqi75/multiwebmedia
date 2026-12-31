# MultiWebMedia Documentation

This directory contains the Valaxy documentation site for MultiWebMedia (`valaxy-theme-press`).

## Development

From the repository root (docs is registered as a workspace):

```bash
bun install
bun run dev:docs      # start docs dev server, usually http://localhost:4859/
bun run build:docs    # build static site to docs/dist
```

Or from `docs/`:

```bash
bun run dev
bun run build
bun run serve
```

## Structure

- `pages/` — English pages at the root, Chinese pages under `pages/zh/`.
  - `guide/` — introduction, quick start, player, admin panel, build/deploy, environment variables.
  - `development/` — architecture, scripts and testing.
  - `api/` — backend API reference.
  - `about/` — project information and links.
- `valaxy.config.ts` — press theme config: nav, per-locale sidebars, social links, i18n routing.
- `site.config.ts` — site title, author, URL, search and llms settings.
- `public/` — docs assets (icon, favicon, screenshots).
- `locales/` — optional Valaxy locale overrides.

## Notes

- English is the default locale (`/`), Chinese is served under `/zh/` with `i18nRouting` enabled.
- The docs site is independent from the app build; see the root scripts `dev:docs` and `build:docs`.
- Update screenshots in `docs/public/screenshots/` when the UI changes (the root `bun run screenshots` command updates `images/` and `public/images/`; copy them here if needed).
