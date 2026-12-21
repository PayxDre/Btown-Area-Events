# Three Towns

Events and things to do in Boyertown (19512), Gilbertsville (19525) and Pottstown (19464), PA. Nothing from farther away.

Next.js 16, TypeScript, Tailwind, Postgres with Drizzle, Supabase Storage, Leaflet, OSRM, Open-Meteo, Resend. The server never scrapes: events arrive through an API-key-protected endpoint, the public form, or `/admin`.

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL, INGEST_API_KEY, ADMIN_PASSWORD, SESSION_SECRET
npm run db:migrate && npm run db:seed
npm run dev
```

Checks: `npm test`, `npm run typecheck`, `npm run lint`, and `bash scripts/smoke.sh` against a running local server.

## Put it online

1. **Supabase**: create a project. Copy the *Transaction pooler* connection string, the project URL, and the secret (service role) key.
2. **Vercel**: import this repository and set the branch. Add the environment variables from `.env.example`. Deploy.

The first deploy creates the tables and loads the starting venues. The photo bucket is created on the first upload. Every table has row-level security on with no policies, so Supabase's public API can't read it.

Email is off until `RESEND_API_KEY` and `DIGEST_FROM` are set. Sending is a button in `/admin`; nothing is emailed automatically.

The default routing server is OSRM's public demo. It is fine for this size because every result is cached. Set `MAPBOX_TOKEN` or `OSRM_URL` if traffic grows.

## Ingest API

All calls need `Authorization: Bearer $INGEST_API_KEY`.

| Call | What it does |
|---|---|
| `GET /api/ingest/upcoming?days=30` | Everything listed or waiting, plus known venues |
| `POST /api/ingest/upload-image` | Multipart `file` or JSON `image_base64`, up to 4 MB. Returns `url` |
| `POST /api/ingest/events` | JSON array, up to 100. Waits in `/admin` unless `?autoPublish=true` |

It refuses places outside the three towns, past dates, Yelp links and hotlinked photos. The same event sent twice updates one listing. Fields a person edited in `/admin` are never overwritten, and rejected events stay rejected.

Field list and scouting steps: [docs/SCOUTING.md](docs/SCOUTING.md).
