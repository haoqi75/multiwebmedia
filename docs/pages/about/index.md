# About MultiWebMedia

MultiWebMedia is an in-development self-hosted web media player built with Vue 3, Vite, TypeScript, Bun and Node's built-in SQLite.

## Links

- **GitHub repository**: <https://github.com/haoqi75/multiwebmedia>
- **README**: [English](https://github.com/haoqi75/multiwebmedia/blob/main/README.md) · [简体中文](https://github.com/haoqi75/multiwebmedia/blob/main/README-zh_CN.md)
- **Author**: haoqi75

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | Vue 3, Vite 8, TypeScript 7, SCSS/PostCSS, FontAwesome 7 |
| Backend | TypeScript, Node HTTP, `node:sqlite`, `node:crypto` |
| Media | ffmpeg (`ffmpeg-static`, bundled at build time) |
| Build | Bun, Gulp 5, esbuild, terser |
| Tests | Bun test runner |
| Docs | Valaxy + `valaxy-theme-press` |

## Project status

MultiWebMedia is under active development. The current feature set includes:

- network and local media playback with format fallback via ffmpeg transcoding,
- SQL media library, play history and stats,
- first-run admin initialization and database-stored credentials,
- guest access switch and session authentication,
- light/dark themes, Chinese/English UI, and optional login hero illustration,
- standalone and single-file builds.

## Documentation site

This documentation is built with [Valaxy](https://valaxy.site/) using the `press` theme. Source files live in `docs/pages/` with English at the root and Chinese under `docs/pages/zh/`.
