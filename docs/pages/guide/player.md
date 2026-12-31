# Player

The home page (`/`, `client/src/views/PlayerView.vue`) is the main player. It is available to guests by default, unless guest access has been disabled by an administrator.

## Adding media

### Network media

Use the **Add network media** panel:

1. Paste an `http(s)` URL (a scheme is optional for convenience; `https://` is added automatically).
2. Choose **Auto detect**, **Video**, or **Audio**.
3. Click **Add & play**.

Remote media is played through `/api/stream?url=...`, which proxies the upstream stream and forwards `Range` headers so seeking works even when the source has CORS restrictions.

### Local files

Use the **Local files** panel to click and select files or drag and drop them onto the drop zone. Local files use `URL.createObjectURL` blob URLs and are revoked when removed or when the playlist is cleared.

Supported extensions include common video/audio formats; the file picker accepts `video/*`, `audio/*`, and extensions such as `.mkv`, `.avi`, `.mov`, `.flv`, `.wmv`, `.ts`, `.m2ts`, `.mpg`, `.rmvb`, `.3gp`, `.ogv`, `.flac`, and `.m4a`. In practice ffmpeg determines what can be decoded.

### Media library

Saved media from the SQL library appear in the **Media library** panel. Click an entry to add it to the playlist and play it. Library entries are managed in the [Admin Panel](/guide/admin).

## Playback controls

- **Play / pause** — click the video or the primary control button.
- **Progress bar** — shows played and buffered ranges; supports seeking.
- **Speed** — 0.5x, 0.75x, 1x, 1.25x, 1.5x and 2x.
- **Volume / mute** — slider and mute toggle.
- **Fullscreen** — enter or exit immersive playback.
- **Playlist** — previous / next transport buttons and per-item removal.

## Format compatibility and transcoding

The player prefers native browser playback. It automatically falls back to server-side transcoding when:

- the media element emits an error, or
- the video track reports no decodable dimensions (`videoWidth` / `videoHeight` is 0).

When fallback starts:

1. Remote URLs are sent directly to `GET /api/transcode?url=...`.
2. Local files are uploaded as raw bytes to `POST /api/transcode/upload`, then played via `GET /api/transcode?id=...`.
3. ffmpeg produces a fragmented MP4 (H.264 video, AAC audio, `yuv420p`, even dimensions) streamed to the browser.
4. Seeking on transcoded media restarts the stream from an offset with the `start` query parameter.

### Readiness and duration

To avoid audio-only or black-screen playback:

- Playback is deferred until the media is ready (`loadeddata` / `canplay`, `readyState >= 2`).
- For video items, decoded video dimensions/frames and detected audio must be available; while loading, a loading overlay is shown.
- If native metadata has no video dimensions, native playback is cancelled and the transcode fallback takes over.
- For streaming/transcoded media whose `HTMLMediaElement.duration` is `Infinity` or `NaN`, `GET /api/media/info` probes the real duration with ffmpeg so the total time and progress bar remain correct.

## Theme and language

- The top bar has a light/dark theme toggle; the preference is stored in `localStorage` under `mwm-theme`.
- The language button switches between Chinese and English (or any configured locale); the preference is stored in `localStorage` under `mwm-lang`.
- On mobile viewports the top actions collapse into a fixed bottom navigation bar (Player / Admin / About / Theme).

## About page

`/about` renders the project README (`README.md` in English or `README-zh_CN.md` in Chinese) as a styled Markdown page. README text is embedded in the frontend bundle at build time, so the deployed app does not need the README files at runtime.
