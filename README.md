# HAYAT | INVITATION MANAGER

Node.js 22 + Express + SQLite (built-in `node:sqlite`) + sharp. One process, one database file.

- All files are flat (no sub-folders): upload them straight to GitHub. Logo, photos, font and the dashboard page are embedded in `assets.js`.
- Dashboard: `/admin`  (separate from public invitations at `/i/<token>`)
- Invitation: cinematic intro → tap → music + reveal, exact Persian text (no RSVP)
- Preview card: server-rendered Open Graph tags and a 1200×630 JPEG at `/og/<eventId>.jpg`

## Quick start (local)
    npm install
    ADMIN_PASSWORD='a-long-password' npm start     # http://localhost:3000/admin
    npm test                                       # full integration test

If `ADMIN_PASSWORD` is not set, a random one is printed once at first start.

## Deploy with HTTPS (any VPS with Docker)
1. Point a domain's DNS A record at the server; open ports 80 and 443.
2. `cp .env.example .env`, edit `DOMAIN` and `ADMIN_PASSWORD`.
3. `docker compose up -d --build`  → https://your-domain/admin (Caddy fetches the certificate automatically).

Without Docker: run `node server.js` behind nginx/Caddy with TLS, set `BASE_URL=https://your-domain` and `NODE_ENV=production`.

## Using it
1. New event → open **Event settings**: date, time, location, cover image, music, texts, colours. Save.
2. **Guests**: add one by one, or import Excel/CSV (columns: name, title, phone; a single column is treated as names). 10,000 rows import in seconds.
3. Per guest: Copy link, WhatsApp (opens chat with a prepared message), Telegram share, Edit, Delete.
4. Report: total invitations and how many opened their link; export everything to CSV with links.
5. Duplicate an event to reuse its texts and design for the next one. No source editing is needed.

## Music
Place a licensed or public-domain classical recording (mp3) at `public/assets/music.mp3`, or upload one per event in Event settings. Music starts only after the guest's tap. If no file exists, a soft built-in synthesized piece plays instead.

## Persistent links (important on free/ephemeral hosting)
Set `TOKEN_SECRET` (a long random string, never change or share it). Each event has a permanent **Event code** (Event settings). Links are computed from secret + event code + guest name + phone, so after any data loss, recreating the event with the same code and re-importing the same list gives the **identical links**. Keep: the secret, the event codes, and the exported guest CSV. RSVP answers are not recoverable this way, only from a backup.

## Security notes
Passwords hashed with scrypt; sessions are random, stored hashed, HttpOnly + SameSite=Strict cookies; login rate-limited; invitation tokens are 128-bit random; each page shows only its own guest's name; invitations are `noindex`; link previews are identical for all guests (no names leak into chat previews); all output is HTML-escaped; HSTS when served over HTTPS.

## Backups
Automatic every 24 h (`BACKUP_HOURS`) into `<DATA_DIR>/backups`, newest 14 kept (`BACKUP_KEEP`). Manual backup and download buttons in the dashboard. To restore: stop the app, copy a backup over `hayat.db`, start again. Also copy `<DATA_DIR>/uploads` off-server periodically.

## Scale
SQLite (WAL, indexed) comfortably handles hundreds of thousands of guests and many simultaneous invitation views on a small VPS. For multiple app servers, swap the data layer for PostgreSQL.
