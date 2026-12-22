# Three Towns

Events in Boyertown (19512), Gilbertsville (19525) and Pottstown (19464), PA.

**Site:** https://payxdre.github.io/btown-area-events/

The site is plain files on GitHub Pages: no database, no hosting account, no keys. Claude searches twice a week, saves what it finds in `data/events.json`, and publishes. The steps are in [docs/SCOUTING.md](docs/SCOUTING.md).

## Turn on the site (once)

Repo **Settings > Pages**. Under "Build and deployment", set Source to **Deploy from a branch**, choose `gh-pages` and `/ (root)`, and save.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Preview at http://localhost:3000/btown-area-events/ |
| `npm run events -- file.json` | Check and add events (`--hold`, `--dry-run`) |
| `npm run photo -- picture.jpg short-name` | Shrink a photo and save it |
| `npm run publish-site` | Build and put the site online |
| `npm test` | Tests |

Weather comes from Open-Meteo. Drive times come from the public OSRM server and are worked out when events are added; other ZIP codes are looked up in the visitor's browser. To use your own domain, set `NEXT_PUBLIC_SITE_ORIGIN` and `NEXT_PUBLIC_BASE_PATH` when building.
