# Environment Variables

All variables are optional unless noted. Set them in your shell, deployment configuration, or a `.env` file when using the single-file build (which injects `.env` loading).

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP listen port. |
| `HOST` | `0.0.0.0` | HTTP listen host. |
| `DATA_DIR` | `./data` beside the entry executable | Directory for the SQLite database `storage.db`. |
| `SESSION_TTL_HOURS` | `168` | Session lifetime in hours. |
| `COOKIE_SECURE` | unset | Set to `1` to add `Secure` to the session cookie (use under HTTPS). |
| `FFMPEG_PATH` | bundled `bin/ffmpeg` → `node_modules/ffmpeg-static` → system `ffmpeg` | Custom ffmpeg executable. Also used as the build-time source when set. |
| `TRANSCODE_DIR` | `<tmp>/multiwebmedia-transcode` | Temporary cache for local files uploaded for transcoding. Files older than 24 hours are cleaned automatically. |
| `CLIENT_DIR` | resolved from `server.js` location | Override the static assets directory. |
| `MWM_ENV_DEBUG` | unset | In the one-file build, set to `1` to debug `.env` loading. |

## Example

```bash
PORT=8080 \
HOST=127.0.0.1 \
DATA_DIR=/var/lib/multiwebmedia \
COOKIE_SECURE=1 \
bun dist/server.js
```

> Admin credentials are **not** configured with environment variables. Initialize the admin account on first launch; it is stored in SQLite.

## Concurrency / limits

- Uploads to `/api/transcode/upload` are temporary and kept for 24 hours.
- Session expiry is enforced in SQL queries against `sessions.expires_at`.
