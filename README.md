# RocketRealm

Aviation photography by Jaghan Vishwanathan, at **rocketrealm.jaghan.com**. It's an Angular site that stays fast with hundreds of photos and needs no database.

```
src/app/site.config.ts      settings: links, email, categories, spots, page sizes
src/app/sections/           one component per page section (hero, logbook, spots…)
src/app/core/               photo data store, split-flap engine, helpers
src/assets/data/photos.json the photo list (written by the script, editable by hand)
src/assets/photos/thumb/    small versions for the gallery (640px tall)
src/assets/photos/mid/      medium versions for phones and backgrounds (1200px)
src/assets/photos/full/     large versions for the viewer (2400px)
src/assets/brand/           logo, mark, favicon
incoming/                   drop new photos here
tools/add_photos.py         turns incoming photos into site photos
.github/workflows/deploy.yml  adds new photos, builds and publishes the site
BUILD.md                    design and build spec
```

## Adding photos: the admin dashboard

The easiest way. It works from any browser, no software needed.

1. Open your **secret admin address** (`https://rocketrealm.jaghan.com/<your-secret-path>`). It isn't linked anywhere and isn't written in this repo; keep it to yourself.
2. **First time on a device:** paste a GitHub token (see below) and press *Sign in*. Only a token from your own GitHub account with write access to this repo is accepted. It's remembered in that browser until you press *Sign out*.
3. **Drop your edited JPEGs** (several at once is fine). Each photo is resized in the browser, and GPS and other EXIF data are removed. The date, camera, lens and exposure fill in automatically, plus the title and keywords if you set them in Lightroom.
4. Fill in the **title** and **category** (required). Optionally add the spot (EDDF / VOMM, or a place), aircraft, registration, operator, a one-line story, and the opening slideshow (see below).
5. Further down, under **On the site**, you can edit any photo's details, switch it into the opening slideshow with **Web** / **Phone**, or delete a photo.

**Opening slideshow:** web and phone each have their own picks (up to 6, newest first), shown in the *Opening slideshow* section. In a photo's form, switch on Web and/or Phone, then **drag inside the preview** (or use the 3×3 grid or arrow keys) to choose what stays in frame on that screen. The preview shows where the ROCKET REALM title sits. With no phone picks, phones show the web picks.
6. Press **Publish**. Everything goes to GitHub as one change, and the site updates about 2 minutes later.

**Getting the GitHub token (once):** GitHub → *Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token*:
- Repository access: *Only select repositories →* `rocketrealm`
- Permissions → Repository permissions → **Contents: Read and write**
- Pick an expiry, generate, copy the token and paste it into the admin page.

**Changing the secret address:** run `node tools/admin-path.mjs <new-path>`, then put the printed hash in `admin.pathHash` in `src/app/site.config.ts`. Only the hash is stored, never the address itself.

## Alternative: Lightroom tags + `incoming/`

### 1. Tag them in Lightroom (once per photo, while you edit)

| Lightroom field | Used for | Example |
|---|---|---|
| Title | Photo title | `Rotation off 07` |
| Keywords | Category | `Launches`, `Airshows`, `Military` or `Civil` |
| Keywords | Spot | `EDDF`, `VOMM` (or `place:Aero India` for anywhere else) |
| Keywords | Aircraft / reg / operator | `ac:A350-1000` `reg:A6-EOE` `op:Emirates` |
| Keywords | Show in the opening slideshow | `featured` (web and phone), or `featured:web` / `featured:phone` |
| Caption | Story line in the photo viewer | `First light on the A350` |

Date, camera, lens and exposure are read from the photo itself. GPS and other EXIF data are removed before anything goes online.

Tip: make a Lightroom keyword set with `EDDF`, `VOMM`, `Launches`, `Airshows`, `Military`, `Civil` and `featured`, so tagging takes one click.

No Lightroom? Put a `photos.csv` in `incoming/` instead, with the columns
`file,title,story,ac,reg,op,cat,spot,place,date,featured` (one row per file name; `featured` is `yes`, `web` or `phone`).

### 2. Export and upload

Export JPEGs (long edge 2400px or more, sRGB, all metadata included), then upload them one of two ways.

**A. From the browser (no software):** on github.com, open the repo → `incoming/` → *Add file → Upload files* → drag the photos in → *Commit changes* to `main`.
The deploy workflow resizes the photos, gives each one a frame number, updates `photos.json`, commits that back, then builds and publishes the site. Check its progress in the **Actions** tab; the site updates about 2 to 3 minutes later.

**B. From your computer:**

```
pip install pillow          # first time only
python tools/add_photos.py
npm start                   # preview at http://localhost:4200
```

Then commit and push.

Each new photo gets the next frame number (RR0017, RR0018 …) and appears at the top of the gallery and the departure board (newest first, by the date it was taken).

### Fixing a photo later

Use the admin dashboard, or edit `src/assets/data/photos.json` (on github.com, use the pencil icon) to change the title, aircraft, category, spot and so on. To remove a photo, delete its line and its two files in `src/assets/photos/`.

## Development

```
npm install
npm start          # dev server on http://localhost:4200
npm run build      # production build in dist/rocketrealm (+ photo pages and 404.html)
```

## Hosting

Every push to `main` builds the site and publishes `dist/rocketrealm` to the `gh-pages` branch (GitHub Pages, custom domain from `src/CNAME`).
Each photo takes about 350 KB for both sizes, so 500 photos come to about 175 MB, which GitHub handles fine. Past a few thousand photos, move the photos to Cloudflare R2 and change the two path helpers `thumb()` and `full()` in `src/app/core/photo.ts`.

## Settings

Links, email, categories, spots and page sizes are in `src/app/site.config.ts`.
