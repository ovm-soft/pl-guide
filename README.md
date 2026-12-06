# threads-map

A browsable overview of a Threads account, hosted on GitHub Pages.

- **Masonry grid**: every post is a thumbnail card at its own proportions, newest first; click opens a preview, then the post on Threads
- **Filter chips** for topic, type (photo, video, gallery, text), year and language; chips combine, counts update as you filter
- **Search** (Pagefind): full text of posts, translations and thread parts
- **Language filter**: 🇵🇱 🇬🇧 🇺🇦 🇩🇪 🇫🇷 chips; a post matches when it has a version in that language
- Everything is static: the Threads API is only used by the scripts, never by visitors

## How the pieces fit

```
Threads API ──fetch_all.py / fetch_new.py──▶ data/raw/*.json      (Python)
                                          │  download_images.py ──▶ public/media/{t,f}/*.webp   (Python)
                                          ▼
                                     build-data.mjs ──▶ src/data/{posts,index,meta}.json   (Node)
                                               ▼
                              astro build + pagefind ──▶ dist/ ──▶ GitHub Pages
```

## 1. Try it with demo data (2 minutes)

Needs Node 20.12 or newer and Python 3.9 or newer (the fetch scripts are Python).

```bash
npm install
pip install -r requirements.txt     # only Pillow, needed for the thumbnails
npm run demo      # fake posts, translations and images
npm run dev       # http://localhost:4321
npm run clean     # remove the demo data again
```

In `npm run dev` the search uses a built-in fallback. The Pagefind index only exists after `npm run build`.


## 2. Your real data

1. Get a long-lived token (see the step-by-step instruction doc: Meta app > Threads Tester > User Token Generator).
2. `cp .env.example ../.env` (one folder **above** the project, so it can never be committed) and paste the token after `THREADS_TOKEN=`. A `.env` inside the project folder is ignored with a warning. For another location set `THREADS_ENV_FILE=/full/path/.env`.
3. First run (everything, takes a few minutes):

```bash
npm run first-run
npm run dev
```

`first-run` = `fetch:all` + `images` + `data`. Image links from the API expire, so images are downloaded right away.

### Later: new posts

```bash
npm run update     # fetch:new + images + data
git add -A && git commit -m "New posts" && git push
```

`fetch:new` (`scripts/fetch_new.py`) reads the newest posts and replies and stops at the first page it already knows, so it takes seconds. Use `python3 scripts/fetch_new.py --rescan 100` to also re-read the newest 100 items (picks up edited text).

### All scripts

| Command | What it does |
| --- | --- |
| `npm run fetch:all` | Python: download all posts and replies into `data/raw/` (`scripts/fetch_all.py`) |
| `npm run fetch:new` | Python: only what is new, merged into `data/raw/` (`scripts/fetch_new.py`) |
| `npm run images` | Python: download images and keep only small thumbnails, 200 px wide (`scripts/download_images.py`) |
| `npm run list` | Lists every post with its shortcode and categories (`-- --none` = only uncategorized, `-- --cat=Name`) |
| `npm run data` | Merge posts, replies and images into `src/data/` |
| `npm run token:refresh` | Python: extend the token by 60 days (`--write` stores a changed token in the token file) |
| `npm run build` / `preview` | Production build with search index / look at it locally |
| `npm test` | Offline tests of the data pipeline against a fake API |

## 3. Languages and flags

- A **reply that starts with a flag** (🇬🇧 🇺🇦 🇩🇪 🇫🇷 ...) is a **translation** of the post it answers.
- A top-level post gets the default language (`pl`). Set `topLevelFlagsMeanLanguage` to `true` in `config/languages.json` if your own posts also start with a flag that marks their language.
- A reply **without** a flag that answers your own post is the **next part of the thread**.
- An unflagged reply to a translation **continues that translation** (long translated threads).
- Replies to other people's posts or comments are ignored.
- Unknown flags are reported by `npm run data`; add them to `config/languages.json` (three places: `flags`, `display`, `names`).

On Windows, Chrome shows flag emoji as two letters (UA, DE). The chips also show the language code, so they stay readable.

## 4. Categories

A post can be in **several categories**. Its categories are, in this order of precedence:

1. `config/overrides.json` > `topics`: post id -> name or list of names
2. `config/categories.json` > `shortcodes`: category -> list of post shortcodes (or full post links)
3. the Threads **topic tag** of the post
4. `config/categories.json` > `rules`: keywords; every rule that matches adds its category
5. none: "Other" (shown as "Inne" in Polish)

The **shortcode** is the last part of a post link: `https://www.threads.com/@pl.guide/post/C1aBcDeF` -> `C1aBcDeF`. Pasting the whole link also works. A shortcode listed under two categories puts the post in both:

```json
{
  "shortcodes": {
    "Podróże":  ["C1aBcDeF", "https://www.threads.com/@pl.guide/post/C2xYzAbC"],
    "Jedzenie": ["C1aBcDeF"]
  },
  "rules": { "Transport": ["pociąg", "lotnisko"] }
}
```

`npm run list` prints every post with its shortcode, date and categories (`npm run list -- --none` shows only posts that have none yet), so you can copy shortcodes from there. `npm run data` warns about shortcodes that match no post. Keywords are matched without case or accents. `config/overrides.json` also lets you hide posts or fix a language.

Site title (also per language in `titles`) and user name are in `config/site.json`.

### Interface language

A switcher in the header changes the language of the site itself (Polski, English, Українська, Deutsch, Français). A visitor sees, in this order: the language they picked (remembered in the browser), their browser language if it is one of these five, otherwise `uiLang` from `config/site.json`. Texts are in `src/i18n.js`; to add a language copy one block there and add its name to `uiLangs`. The one-page-per-post pages (`/post/...`) stay in the `uiLang` language.

## 5. Publish on GitHub Pages

The site is static: GitHub builds it from the repository, nothing runs on a server. Steps:

1. **Create the repository** on GitHub (`New repository`, no README). Free accounts need a **public** repository for Pages; private repositories need a paid plan. The repo gets short excerpts, small thumbnails and links, never the full texts (see *Only excerpts are published* below).
2. **Check what gets committed**: `git status` must not show a token. The token file is `../.env`, outside the project. If the git repository root is a folder *above* the project, make sure `../.env` is not inside it (or set `THREADS_ENV_FILE` to a path elsewhere, e.g. `~/.threads-map.env`).
3. **Push** (once `npm run first-run` has produced the data):

```bash
npm install                     # creates package-lock.json, commit it
git init -b main
git add -A
git status                      # look it over
git commit -m "Initial site"
git remote add origin git@github.com:<user>/<repo>.git
git push -u origin main
```

4. **Turn Pages on**: repository **Settings > Pages > Build and deployment > Source: GitHub Actions**.
5. The push starts `.github/workflows/deploy.yml` (see the **Actions** tab, about 1 to 2 minutes). The site is then at `https://<user>.github.io/<repo>/`. The workflow works out the address by itself.
   - **Custom domain** (for example `guide.example.com`): add repository variables `SITE_URL` = `https://guide.example.com` and `BASE_PATH` = `/` (Settings > Secrets and variables > Actions > Variables), set the domain under Settings > Pages and create the DNS record GitHub shows. A repository named `<user>.github.io` also serves from the root.
6. **New posts later**: `npm run update`, then `git add -A && git commit -m "New posts" && git push`. Every push to `main` deploys again.

**Updates are done on your computer** (`npm run update`, then commit and push), because the full texts in `data/raw/` stay local and are not in the repository. There is no automatic update workflow for that reason.

### The token expires after 60 days

Refreshing needs the token to be at least 24 hours old and not yet expired. Refresh at least every ~50 days (`npm run token:refresh -- --write`). If it expires, create a new one in the Meta dashboard.

## Project layout

```
config/            site, languages, categories, overrides (edit these)
scripts/           fetch_all.py, fetch_new.py, download_images.py, refresh_token.py (Python, share threads_api.py)
                   build-data.mjs, make-demo-data.mjs, clean.mjs (Node); py.mjs finds your Python
  lib/             flag parsing and helpers for the Node scripts
src/pages/         index (the grid) and post/[id] (one static page per post, indexed by Pagefind)
src/scripts/       app, masonry, panel, search (plain JavaScript)
src/data/          generated JSON with excerpts only (commit it)
data/raw/          raw API data with the FULL texts (stays on your computer, git-ignored: back it up)
public/media/t/    small thumbnails (commit them); full-size images are never saved
test/              offline pipeline tests
```

## Good to know

- **Large accounts**: the grid adds cards in batches while you scroll and loads images lazily, so it stays smooth with thousands of posts.
- **Python**: the npm scripts call `scripts/py.mjs`, which tries `python3`, `python` and `py` (Windows), so the same commands work everywhere. You can also run the scripts directly, e.g. `python3 scripts/fetch_all.py`.
- **Only excerpts are published**: every post, translation and thread part is cut to its first `excerptChars` characters (150 by default, `config/site.json`), at a word boundary, ending with "…". The site, the search index and the repository contain only those excerpts; the button on a cut post says "Read the full post on Threads". The full texts exist only in `data/raw/` on your computer (git-ignored) and in Threads. Search finds what is in the excerpts. Image descriptions (alt text) are cut the same way. Categories by keyword rules are still decided from the full text, locally. If you ever committed `data/raw` before, it is still in the git history: remove it with `git rm -r --cached data/raw`, and ask for help if you need to purge the history.
- **Images are small on purpose**: only a thumbnail (200 px wide by default, `thumbWidth` in `config/site.json`) is saved. You can see what a post is about, but text in infographics is not readable, and the original is never stored. `npm run images` also removes the links to the full-size originals from `data/raw`, shrinks thumbnails from older runs and deletes an old `public/media/f` folder. Pillow is required: without it nothing is saved. A visitor can still open the post on Threads, where the full image is.
- The API only provides image files for photo and carousel posts. For videos the poster image is used.
- **Copyright-flagged media**: Threads omits the permalink for those posts; the site links to your profile instead.
- **Privacy**: only the content of the posts you already published is used. The token lives in `../.env`, outside the project, and is never part of the site.

## What was tested

Tested in a sandbox: all scripts (Python fetchers included) against a fake Threads API (`npm test`), the UI in Chromium with demo data (masonry grid, filter chips, panel, search fallback, batch loading, phone width, language switcher).

**Not tested there** (no network access): `astro build`, the Pagefind index, the GitHub workflows and the real Threads API field names. The scripts fall back to smaller field lists if the API rejects a field. If a step fails, the message says which one;.
