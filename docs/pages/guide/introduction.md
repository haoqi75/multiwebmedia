# Introduction

<p align="center">
  <img src="/README-logo.jpg" width="720" alt="MultiWebMedia logo" />
</p>

MultiWebMedia is a self-hosted web media player and media library for network URLs and local files. It combines a Vue 3 frontend, a runtime-agnostic TypeScript/Node backend, SQLite storage and automatic ffmpeg transcoding so that formats browsers cannot natively decode still play smoothly.

## Highlights

- **Video & audio playback** — progress seeking, volume, playback speed, fullscreen and a playlist.
- **Automatic format fallback** — if native playback fails or no video track can be decoded, the player switches to server-side ffmpeg transcoding and streams fragmented H.264/AAC MP4.
- **Reliable startup** — playback waits until a video frame and audio are actually ready; total duration is probed with ffmpeg for streaming/transcoded media so the progress bar stays accurate.
- **Stream proxy** — `/api/stream` forwards remote media and `Range` requests for smoother cross-origin playback.
- **SQL media library** — `node:sqlite` stores media, play history, sessions and site settings in one `storage.db`.
- **Admin panel** — manage media entries, inspect stats/history, update the admin account and toggle login-page/guest-access settings.
- **Access control** — first-run admin initialization, HttpOnly session cookies (or Bearer tokens) and an optional guest-access lock.
- **Standalone builds** — `dist/` and the single-file `dist/multiwebmedia.js` require no `node_modules` and bundle a static ffmpeg binary.
- **Theme & i18n** — light/dark glass themes and Chinese/English UI persisted in `localStorage`.

## Screenshots

| Home | Admin panel |
| :---: | :---: |
| ![Home](/screenshots/home.png) | ![Admin panel](/screenshots/admin.png) |
| **Login page** | **About page** |
| ![Login](/screenshots/login.png) | ![About](/screenshots/about.png) |

## How it fits together

1. The **player** adds remote URLs (through `/api/stream`) or local files (via object URLs) to a playlist.
2. If a browser cannot decode the media, `MediaPlayer.vue` uploads local files (or passes the remote URL) to the **transcode API**, which converts it with ffmpeg into browser-friendly fragmented MP4.
3. Playback events and metadata (including duration probes) are recorded by the **backend** and stored in SQLite.
4. The **admin panel** exposes media CRUD, stats, history, account settings and site settings behind session authentication.

Continue with [Quick Start](/guide/quick-start), or jump to the [Player](/guide/player) and [Admin Panel](/guide/admin) guides.
