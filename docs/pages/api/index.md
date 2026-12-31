# API Reference

Base path: `/api`. Responses are JSON unless noted; errors use `{ "error": "message" }` with an HTTP status code.

Authentication: send the `mwm_session` HttpOnly cookie (set by login) or an `Authorization: Bearer <token>` header. When `guestAccessEnabled` is `false`, media/history/stream/transcode/media-info endpoints return `401` without a valid session.

## Health

### `GET /api/health`

Returns server status, uptime and the SQLite database path.

```json
{ "status": "ok", "uptime": 12.3, "database": "/path/to/storage.db" }
```

## Auth

### `GET /api/auth/status` (public)

```json
{ "initialized": true, "guestAccessEnabled": true, "authenticated": false }
```

### `POST /api/auth/setup` (public only before initialization)

Body: `{ "username": "...", "password": "..." }` (username 1–64 chars, password 4–128 chars). Creates the admin account in SQLite and starts a session. Returns `201` with session info + `Set-Cookie: mwm_session=...`; `409` if already initialized.

### `POST /api/auth/login`

Body: `{ "username": "...", "password": "..." }`. Returns `200` with `{ authenticated, initialized, username, token, expiresAt }` and sets the session cookie. Returns `409` while uninitialized, `401` for wrong credentials.

### `POST /api/auth/logout`

Deletes the current session and clears the session cookie.

### `GET /api/auth/me`

Returns `{ authenticated: true, username }` for a valid session; `401` with `{ authenticated: false, initialized }` otherwise.

### `PUT /api/auth/credentials` (auth required)

Body: `{ "username": "...", "newPassword"?: "..." }` (also accepts `password`). Updates the admin account, rehashes if a new password is provided, and updates existing session usernames.

## Media library

### `GET /api/media` (guest access dependent)

Returns `{ items: LibraryMedia[] }` ordered newest first. Each item has `id`, `title`, `url`, `kind`, `createdAt`, `updatedAt`.

### `POST /api/media` (auth required)

Body: `{ "title"?: "...", "url": "http(s)://...", "kind"?: "video" | "audio" }`. Returns `201` with the created entry.

### `PUT /api/media/:id` (auth required)

Same body fields as create; updates the entry. Returns `404` if not found.

### `DELETE /api/media/:id` (auth required)

Deletes an entry; returns `{ ok: true }` or `404`.

### `GET /api/media/info?url=<http(s) URL>` / `GET /api/media/info?id=<upload ID>` (guest access dependent)

Probes total duration with ffmpeg. Returns `{ "duration": seconds | null }`.

## History & stats

### `GET /api/history?limit=50` (auth required)

Returns `{ items: HistoryEntry[] }` (limit clamped 1–200).

### `POST /api/history` (guest access dependent)

Body: `{ title, url, kind, source?, mediaId? }`. Records a play event; returns `201` with the created entry.

### `DELETE /api/history` (auth required)

Clears history; returns `{ "removed": number }`.

### `GET /api/stats` (auth required)

```json
{ "mediaTotal": 0, "videoCount": 0, "audioCount": 0, "historyCount": 0 }
```

## Settings

### `GET /api/settings/public` (public)

```json
{ "loginGirlEnabled": true, "guestAccessEnabled": true }
```

### `GET /api/settings` (auth required)

Returns the full site settings object.

### `PUT /api/settings` / `PATCH /api/settings` (auth required)

Accepts a partial update of `loginGirlEnabled` and/or `guestAccessEnabled` booleans. Returns the updated settings. Requires at least one field.

## Stream proxy

### `GET /api/stream?url=<encoded http(s) URL>` (guest access dependent)

Fetches the remote media, forwards `Range` and returns upstream status/headers. Non-http(s) URLs are rejected with `400`.

## Transcoding

### `POST /api/transcode/upload` (guest access dependent)

Raw file bytes in the request body; returns `201` with `{ "id": "uuid", "size": number }`. Uploads are stored in `TRANSCODE_DIR` and pruned after 24 hours.

### `GET /api/transcode?url=<encoded URL>&start=<seconds>` or `GET /api/transcode?id=<upload ID>&start=<seconds>` (guest access dependent)

Streams a fragmented MP4 (H.264/AAC) produced by ffmpeg. `start` is clamped to 0–864000 seconds. Returns `503` with a clear error if ffmpeg is unavailable, `404` for unknown upload IDs, `400` for invalid parameters, and `502` if transcoding fails before output starts.
