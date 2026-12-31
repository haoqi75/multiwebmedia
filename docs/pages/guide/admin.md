# Admin Panel

Open `/admin` (for example `http://localhost:3000/admin`). If guest access is disabled or you are not signed in, the app redirects you to `/login` and returns you to the requested page after login.

## Login and account initialization

- On first use, any page shows the **Initialize admin** form. Choose a username and a password (minimum 4 characters). The account is stored in the SQLite `admin_account` table with a salted `scrypt` password hash.
- After setup, sign in on `/login` with those credentials. A random session token is stored in the `sessions` table and sent via the HttpOnly cookie `mwm_session` (or use `Authorization: Bearer <token>` for API clients).
- Login sessions expire after `SESSION_TTL_HOURS` (default 168 hours).

## Dashboard

The admin page includes:

- **Stats cards** — total media, video count, audio count and play history count.
- **Media form** — add a new media entry or edit/delete an existing one (title, URL, kind).
- **Media library table** — list all entries, edit or delete, and open the original URL.
- **Admin account panel** — change the username and optionally set a new password. Existing sessions are updated to the new username.
- **Settings panel**:
  - **Show login-page `girl.jpg` illustration** — toggles the login hero image.
  - **Allow guest access** — when disabled, only signed-in users can use the player and media APIs.
- **Play history panel** — view playback records and clear all history.

## Media management

Each media entry has:

| Field | Description |
| --- | --- |
| Title | Display name in the media library and playlist. |
| URL | An `http(s)` media address. |
| Kind | `video` or `audio`. |

Media writes, library queries requiring auth and stats are protected by the session. `GET /api/media` is public while guest access is enabled.

## Play history

When playback starts, the player reports a history record with the media title, URL, kind and source (`local`, `remote`, or `library`). History is visible to signed-in admins and can be cleared from the admin panel.

## Settings storage

Settings are stored as key/value rows in the SQLite `settings` table:

- `login_girl_enabled` — whether `/login` shows the `girl.jpg` illustration (default enabled).
- `guest_access_enabled` — whether guests may use the player and public media endpoints (default enabled).

These values are exposed publicly through `GET /api/settings/public` so the login/app shell can react before authentication.
