# Modul Labs website

The Modul Labs site: a static website (HTML, CSS, JavaScript, no build step) plus a few Vercel functions that email the forms and run the admin page.

## Folders

| Folder | What it holds |
|---|---|
| `web/` | **The website.** This is what Vercel serves. |
| `web/api/` | Server functions: `enquiry.js` (contact form), `layout.js` (Designer requests), `admin/…` (admin page settings) |
| `web/js/` | `hero.js` (home page 3D), `assembly.js` (How it works), `layouts.js` (the Designer) |
| `web/models/`, `web/skins/`, `web/textures/` | Frames, skins and furniture for the 3D scenes |
| `web/data/rooms.json` | The rooms the home page hero cycles through |
| `web/img/`, `web/logo/`, `web/fonts/` | Photos (WebP), the Modul wordmark, BDO Grotesk (WOFF2) |
| `scripts/` | Dev server and the Python tools used to build models, rooms and previews |
| `tests/` | Tests for the server functions (fake mailer and storage) |

## Run it locally

```bash
cd web
npm install
npm test
npm run dev
```

- `npm test` runs the API tests. Nothing is emailed and no real settings are touched.
- `npm run dev` serves the site at http://127.0.0.1:5182 with working forms: emails are captured, not sent (see `/__dev/sent`). The local admin password is `modul-dev`.

## Put it live

Deploy on Vercel with the **Root Directory** set to `web` and Framework Preset *Other*. The mail and admin settings go in Vercel's environment variables, never in this repo. Full steps are in [GO-LIVE.md](GO-LIVE.md).
