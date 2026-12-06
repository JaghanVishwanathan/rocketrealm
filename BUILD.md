# RocketRealm: Build Spec

Spec for building and maintaining **rocketrealm.jaghan.com**, the aviation photography site of Jaghan Vishwanathan.
The site is an **Angular 17** app (`src/app`). It was ported from a plain HTML/CSS/JS reference design; this document records that design, so keep the look and motion exactly as described here.

> For AI assistants: read this file first, then `src/app/site.config.ts`, `src/app/core/` and `src/app/sections/`. Never embed images as base64. Photos are loaded from `src/assets/photos/` by path. The split-flap engine (`src/app/core/flap.service.ts` + the `x0`/`x1` keyframes in `src/styles.css`) must keep the motion in §5 exactly. Never write per-frame styles from JavaScript.

---

## 1. What the site is

A dark, departure-board-themed portfolio that must stay fast and tidy with **hundreds of photos**.

- **Disciplines:** Rocket launches, Airshows, Military, Civil
- **Home spots:** Frankfurt **EDDF** (always listed first), Chennai **VOMM**. Never say on the site where Jaghan lives.
- **Kit:** Canon EOS 200D II, Sigma 150-600mm
- **Tagline:** "Capturing the beauty of flight, *one shot at a time.*" The second half is set in the muted colour.
- **Links:** Instagram `https://www.instagram.com/rocketrealm`, MissionWatch `https://missionwatch.jaghan.com/`, about `https://jaghan.com`, email `jaghan2001@gmail.com`
- **Angular 17 (NgModule + signals), no UI libraries.** Built by `ng build` into `dist/rocketrealm` and published to GitHub Pages.

## 2. File layout

```
src/index.html                      document head (fonts, favicon, meta)
src/styles.css                      tokens, shared classes, flap tiles, keyframes
src/app/site.config.ts              SITE settings block (section 9)
src/app/core/photo.ts               Photo type, thumb()/full() path helpers, formatters, text scramble
src/app/app.routes.ts               routes: site, /photo/:id, hidden admin (matched by hash)
src/app/site/                       site layout + the /photo/:id child route
src/app/core/photo-store.service.ts photo data, filters, newest-first sort, open photo, prev/next
src/app/core/flap.service.ts        split-flap scheduler (section 5)
src/app/core/in-view.directive.ts   shared IntersectionObserver (reveal, load more)
src/app/sections/*                  header, hero, intro, logbook, gallery, departure-board,
                                    spots, launch-watch, about, site-footer, lightbox
src/app/admin/                      admin dashboard (lazy-loaded): GitHub client, in-browser
                                    image pipeline, path hash
src/assets/data/photos.json         [ {...}, ... ]  (generated, hand-editable)
src/assets/photos/thumb/RR0001.jpg  640 px tall, q78, for the gallery
src/assets/photos/full/RR0001.jpg   2400 px long edge, q84, for the viewer, hero, spots
src/assets/brand/mark.png           transparent line-art mark (photographer + arc), nav and favicon source
src/assets/brand/favicon.png        64 px mark on Tarmac
src/assets/brand/logo.jpg           full logo on black (illustration + arc + wordmark), footer
src/CNAME                           custom domain for GitHub Pages
incoming/                           drop zone for new photos (+ optional photos.csv)
tools/add_photos.py                 ingest script (Pillow only), the fallback to the admin
tools/postbuild.mjs                 after ng build: photo/<id>/index.html pages + 404.html
tools/admin-path.mjs                prints the hash for a new secret admin path
.github/workflows/deploy.yml        ingests incoming/, builds, publishes to gh-pages
README.md                           owner-facing how-to
BUILD.md                            this file
```

`photos.json` is fetched at runtime with `HttpClient`, so adding photos changes only data and image files.

**URLs (no `#`).** The Angular Router uses normal paths. `/` is the site; `/photo/RR0012` is the site with that photo open. It's a child route of the site layout, so opening a photo never re-creates the hero. Section links (Logbook, Spots, About, logo) smooth-scroll and leave the address bar unchanged. GitHub Pages has no server-side routing, so `tools/postbuild.mjs` writes a real `photo/<id>/index.html` for every photo (HTTP 200, with Open Graph title and image for link previews) and a `404.html` copy of the app for every other path.

**Admin (hidden).** The dashboard lives at a secret path known only to the owner. The repo and bundle hold only its hash (`SITE.admin.pathHash`, matched by `adminMatcher` in `app.routes.ts`). Any other unknown path redirects to `/`. The page is `noindex` and linked from nowhere. Access is checked against GitHub: a pasted token is accepted only if it belongs to `SITE.admin.owner` and that account can push to the repo. The token stays in that browser's `localStorage`. Uploads are resized in the browser (2400 px q84 + 640 px q78, EXIF/GPS dropped), and all changes are published as **one commit** via the Git Data API, which triggers the deploy workflow.

Implementation notes:
- The flap tiles are built as raw DOM by the engine, so their CSS lives in global `styles.css`. Every rAF loop, scroll listener, timer and observer runs outside NgZone.
- Gallery: one flat `@for` tracked by id inside a `flex-wrap` container. Sizes come from the justified-row maths (section 6), floored to 0.1 px so lines break exactly at row ends. Angular keeps each tile's DOM across relayouts, so images are never rebuilt.

## 3. Brand

### Colours ("Runway Night")
| Token | Hex | Use |
|---|---|---|
| `--bg` Tarmac | `#0A0A0B` | page background |
| `--panel` Panel | `#131315` | cards, spot panels |
| `--line` | `#222226` | hairlines |
| `--line2` | `#36363B` | control borders |
| `--ink` Flap white | `#ECECE6` | text, primary buttons (ink on Tarmac) |
| `--mute` | `#8F8F89` | secondary text |
| `--or` International Orange | `#FF4F00` | accent (see rule) |
| `--amber` Board amber | `#F7C948` | photo IDs (RR0001), board text, kit chips |
| `--green` | `#5BD68A` | board "class" column |

**Orange rule:** one loud orange per screen. Orange is used for: the gradient inside the hero flap letters, the EDDF/VOMM flap letters in Spots, and the ICAO codes in the intro sentence. Everything else (buttons, arrows, links) is ink, mute or amber. Never put the "/" slash after the wordmark.

**Horizon arc:** the white-to-orange curve from the logo. It lives inside the logo artwork only. Do not draw a separate arc under the hero.

### Type (Google Fonts)
`Archivo:wdth,wght@62..125,100..900` and `IBM Plex Mono:wght@400;500;600`
- **Wordmark / big headings:** Archivo 700-800, `font-stretch:125%` (Expanded). Wordmark letter-spacing `.2em`; big headings `-.03em`.
- **Body, captions:** Archivo 400-500.
- **Data (photo IDs, regs, ICAO, dates, eyebrows):** IBM Plex Mono, uppercase, letter-spacing `.1-.12em` for eyebrows.

### Logo use
- Nav: `assets/mark.png` at 38 px tall + "ROCKETREALM" (Archivo Expanded 700, 14 px, `.2em` tracking). Hovering the logo scrambles the text back into place.
- Footer: `assets/logo.jpg` with `mix-blend-mode:screen` (its black background disappears into Tarmac), max 520 px wide, tagline under it.
- The illustration has no light-background version. Dark backgrounds only.

## 4. Page structure (top to bottom)

1. **Header**: fixed, transparent over the hero; becomes `rgba(10,10,11,.85)` with backdrop blur and a bottom hairline after scrolling past 60% of the viewport. Links: Logbook, Spots, MissionWatch ↗, About, plus an "Instagram" pill (outline; ink fill on hover). Links that leave the site open in a new tab. Below 900 px the text links hide and a Menu button opens a full-screen sheet with all of them.
2. **Hero** (`100svh`, min 640 px):
   - Full-bleed slideshow, with separate picks for web and phone (`web` / `phone`, each an `object-position` crop alignment set in the admin; web falls back to the latest landscape photos, phone falls back to the web picks; phone = max-width 760 px), max 6 slides, 6.5 s each. Each slide cross-fades in 1.6 s while slowly zooming from `scale(1.02)` to `scale(1.1)` over 8 s, linear.
   - Scrim: `linear-gradient(180deg, rgba(10,10,11,.5) 0%, transparent 22%, transparent 50%, rgba(10,10,11,.92) 100%)`, plus a soft dark radial gradient at the bottom left behind the title.
   - Bottom left: the **split-flap board** "ROCKET" / "REALM" (two rows, 5 px gaps, section 5), then the tagline, which fades up once both rows have landed.
   - Bottom right: "now showing", which is the photo ID in amber mono (re-scrambles on each slide), the title, aircraft · operator in mono, and a 42 px progress bar per slide (animated with `scaleX`). Clicking it opens that photo. Hidden below 900 px.
3. **Intro**: one large sentence (clamp 30-64 px, weight 500): "Rocket launches, airshows, military and civil aviation*, shot mostly from the fences at* Frankfurt **EDDF** *and* Chennai **VOMM**." The muted parts use `--mute`; the ICAO codes are mono, orange, 0.8 em. Below it, stats: number of frames, 4 disciplines, 2 home spots (a 3-column grid on phones).
4. **Logbook** (the gallery; id `logbook`):
   - Eyebrow "Every frame, newest first", heading "Logbook".
   - **Sticky filter bar** (sticks under the 68 px header; on mobile it is static and the tabs scroll sideways):
     - category tabs with counts (only categories that have photos; order from `SITE.categories`, then any extra categories found in the data)
     - spot `<select>` (All spots, Frankfurt · EDDF, Chennai · VOMM, Elsewhere, each with a count)
     - search (matches id, title, aircraft, reg, operator, place, spot, category; 160 ms debounce)
     - a Gallery / Departure board view toggle
   - Result line: "N frames" … "NEWEST FIRST".
   - Then either the gallery or the board (sections 6 and 7).
5. **Spots** (id `spots`): eyebrow "Home spots", heading "Spots", two equal panels, **EDDF first**. Each panel has:
   - the ICAO code as flap tiles in orange, which flip in when 60% of the panel scrolls into view
   - the city as the heading, then the airport name · runways in mono
   - a footer reading "N photos →", or "Photos coming soon" when none are tagged
   - as background, the first landscape photo tagged with that spot (opacity .5, zooms on hover)
   Clicking a panel sets the spot filter and scrolls to the Logbook.
6. **MissionWatch**: a full-width black panel linking to MissionWatch (new tab). A rocket launch photo (`SITE.missionWatchImage`) fills the right side and fades into black on the left, with a dark gradient at the bottom. Two thin orbit rings with white dots rotate (12 s and 7 s, opposite directions). Eyebrow "MissionWatch" in amber, heading "Upcoming launches, / live and more.", and a white "Open MissionWatch ↗" pill.
7. **About** (id `about`): two columns. Left: eyebrow, the bio (below), and kit chips (amber mono pills). Right: a contact list (Instagram, Prints & licensing → email, MissionWatch, More about me → jaghan.com; all open in a new tab); each row slides 10 px right and turns amber on hover.
   Bio: "I'm Jaghan Vishwanathan, a full-stack developer who spends his spare time at the airport fence. I photograph rocket launches, airshows, military and civil aviation, mostly at Frankfurt and Chennai."
8. **Footer**: centered logo and tagline; a legal line in mono: "© {year} Jaghan Vishwanathan" … "All frames reserved. Not for reuse without permission."

Spacing between sections: `clamp(120px,14vw,200px)`. Page side padding `clamp(18px,3vw,40px)`; max width 1520 px.

## 5. The split-flap board (most important: keep exactly)

Modelled on the Solari boards in Frankfurt Terminal 1. Requirements:
- All tiles are **on screen from the first frame**, as blank black flaps. There is no stagger in when tiles appear.
- All tiles **start flipping at the same moment** (400 ms after load) and step **forward through the drum** `' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'`. Each tile makes 6-10 flips (random, so every tile lands in under 0.9 s) and stops on its own letter, so tiles land at slightly different times.
- Each flip lasts **82 ms**. In the first half, the old character's top half falls from 0° to −90° (ease-in, darkening to 55% black). In the second half, the new character's bottom half swings from 90° to 0° with a small overshoot (`easeOutBack`, c = 1.6), and a shade fades out from 45%.
- **One `requestAnimationFrame` loop** schedules every tile; the flip motion itself runs as compositor CSS animations (see below). Only `transform` and `opacity` are animated: no CSS `filter`. It must hold 60 fps even while the page is loading.
- **Gradient letters:** the hero letters use one continuous horizontal gradient across a 6-column grid. Both rows use `--n: 6`, so REALM's M lines up under the E. The gradient stays fixed while letters change.
  `linear-gradient(90deg, #F4E9DF 0%, #FAD3B3 14%, #FFAE74 36%, #FF7B33 62%, #FF4F00 86%, #FF4F00 100%)`, applied through `background-clip:text`, with each tile's slice set by `--k` (column index).
- Tile backplate `#050506`, so the 2 px split between the halves is solid dark and never shows the photo behind. Small hinge pins sit at both sides of the split.
- `prefers-reduced-motion`: show the final letters at once, with no flipping.

### Tile CSS
```css
.tile{position:relative;display:block;width:clamp(38px,6vw,92px);aspect-ratio:.74;font-weight:700;font-stretch:112%;font-size:clamp(28px,5.1vw,80px);color:#ECECE6;perspective:500px;border-radius:5px;box-shadow:0 14px 28px rgba(0,0,0,.45);background:#050506;contain:layout style}
.tile>span{position:absolute;left:0;right:0;height:calc(50% - 1px);overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden}
.tile .t,.tile .ft{top:0;border-radius:5px 5px 1px 1px;background:linear-gradient(#1C1C1F,#151517)}
.tile .b,.tile .fb{bottom:0;border-radius:1px 1px 5px 5px;background:linear-gradient(#121214,#0D0D0F)}
.tile .ft{transform-origin:50% 100%;z-index:2;will-change:transform}
.tile .fb{transform-origin:50% 0;z-index:2;will-change:transform;transform:rotateX(90deg)}
.tile i{position:absolute;left:0;right:0;height:200%;display:flex;align-items:center;justify-content:center;font-style:normal;line-height:1}
.tile .t i,.tile .ft i{top:0}.tile .b i,.tile .fb i{top:-100%}
.tile u{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none}
.tile:before,.tile:after{content:"";position:absolute;top:calc(50% - 3px);width:3px;height:6px;background:#2C2C30;border-radius:1px;z-index:3}
.tile:before{left:-1px}.tile:after{right:-1px}
.grad .tile i{background:linear-gradient(90deg,#F4E9DF 0%,#FAD3B3 14%,#FFAE74 36%,#FF7B33 62%,#FF4F00 86%,#FF4F00 100%);background-size:calc(var(--n) * 100%) 100%;background-position:calc(var(--k) / (var(--n) - 1) * 100%) 0;-webkit-background-clip:text;background-clip:text;color:transparent}
.icao .tile i{color:#FF4F00}
.icao .tile{width:clamp(44px,5vw,78px);font-size:clamp(32px,4.2vw,64px)}
```
Each tile holds 4 halves: `.t` (static top, shows the next character), `.b` (static bottom, shows the current one), `.ft` (falling top flap, current) and `.fb` (landing bottom flap, next). The `<i>` inside each half is twice the half's height and offset, so every half shows exactly its half of the glyph.

### Flap engine (`src/app/core/flap.service.ts` + keyframes in `src/styles.css`)
The motion of each flip is a CSS keyframe animation on `.ft`, `.fb` and their `<u>` shades, which the compositor plays at the display's refresh rate. The two easings are exact, not approximations, because both are cubic polynomials:
- ease-in `x²` = `cubic-bezier(1/3, 0, 2/3, 1/3)`
- `easeOutBack` with c = 1.6 = `cubic-bezier(1/3, 1.5333, 2/3, 1)`; the shade's overshoot below 0 clamps exactly like `(1 − min(1,k)) · .45`.

The single rAF loop only acts at flip boundaries. At each one it sets the four letters (`.t` = next, `.b` = current, `.ft` = current, `.fb` = next) and alternates the tile between classes `x0` and `x1`. Each class names its own copy of the keyframes, so every flip restarts the animation without a forced reflow. When a tile lands, both classes are removed and the tile is back in its static resting state.

Why: the original engine wrote `transform`/`opacity` from JavaScript on every frame, which pushed every frame through style, layout, paint and a document-wide layerize on the main thread. Any main-thread hitch (data arriving, the gallery rendering) froze the flaps mid-flip. Measured over the flap window, layerize fell from ~300 ms to ~20 ms and paint from ~135 ms to ~12 ms, and the main thread now costs ~0.6 ms per frame.

Scheduling around the board: the flips start 400 ms after load, and not before the Archivo webfont is ready (capped at 1.2 s), so glyphs never swap mid-flip. The first hero photo is decoded off the main thread (`img.decode()`) before it fades in. The gallery's first layout waits for idle time. The hero progress bars animate `transform: scaleX()`, not `width`.

### Other motion
| Element | Motion |
|---|---|
| Logo text (hover) | Text scramble: resolves left to right, 0.5 characters per 30 ms tick, random letters and digits for unresolved letters. |
| Hero "now showing" ID | Same scramble, 22 ms ticks, re-run on each slide. |
| Gallery tiles | Fade up 24 px over .8 s on entering the viewport (IntersectionObserver). Each image fades in on load over its average-colour placeholder. Hover: image `scale(1.045)` over 1.2 s; a caption gradient rises with the title, aircraft · operator and the amber ID. |
| Board rows | Each page flips in row by row: `rotateX(-90deg → 10deg → 0)`, .55 s, 45 ms stagger. Hover: row background `#18181B`, a 190×124 thumbnail pops in at the right, and the arrow moves 5 px. |
| Lightbox | Opens with a top-to-bottom `clip-path` wipe (.5 s). The image fades from .2 to 1 when loaded. |
| Spot / Launch panels | Background image `scale(1.05)` over 1.4 s on hover. |
| Easing | `--ease: cubic-bezier(.2,.7,0,1)` everywhere except the flaps. |
| Reduced motion | All animation and transitions off; final states shown. |

## 6. Gallery: justified rows (scales to hundreds)

- Data is sorted **newest first**: by `date` descending; undated photos go after dated ones, ordered by id descending.
- Photos load **40 at a time** (`SITE.perPage`). A "Load N more · M left" button is also auto-triggered by an IntersectionObserver with a 600 px root margin, so scrolling loads more automatically.
- Layout: target row height is 330 px (≥1100 px wide), 260 px (≥600 px) or 180 px (below that), with an 8 px gap. Add photos to a row (each adds `w/h` to the row's sum) until `sum*target + gaps ≥ containerWidth`, then set the row height to `(W − gaps)/sum`. The last row keeps the target height if stretching it would make it more than 1.25× the target.
- Build each tile's DOM once and keep it by id (an `@for` tracked by `id`). On relayout (filter change, load more, resize debounced 150 ms), only reassign widths and heights. Never rebuild the images.
- Each tile is an `<a routerLink="/photo/RR0012">` with the average colour (`c`) as its background, `<img loading="lazy" decoding="async">` from `src/assets/photos/thumb/`, and the hover caption.
- Empty result: "Nothing here yet. Try another category or spot."

## 7. Departure board view

- A card titled "Departures" with a live clock: "LOCAL HH:MM:SS" in amber mono, updated every second.
- Columns: `DATE (DD MON YY) · FRAME (RR0001) · TITLE · AIRCRAFT · REG · OPERATOR · FROM (ICAO, or the first 4 letters of the place, or ----) · CLASS · →`
  Grid: `96px 84px minmax(0,1.4fr) 140px 96px minmax(0,1fr) 96px 110px 20px`. Text is amber, FRAME and FROM are ink, CLASS is green, and everything is uppercase mono.
- 18 rows per page (`SITE.boardPerPage`), with "← Earlier" and "Later →" buttons and "PAGE 01 / 05".
- Below 900 px, show only FRAME, TITLE, CLASS and the arrow.

## 8. Photo viewer (lightbox)

- **Deep links:** `/photo/RR0012` opens that photo, and the back button, Esc or Close returns to the page (to `/` when the link was opened directly). Prev/next navigate with `replaceUrl`, so the history doesn't fill up. "Copy link" copies `https://rocketrealm.jaghan.com/photo/RR0012`.
- Layout: the image on the left (contained, `max-height: 100svh − 56px`) with round ← → buttons, and a 360 px sidebar on the right. Below 900 px the sidebar stacks under the image and the arrow buttons hide (swipe instead).
- Sidebar: the amber ID, "Copy link" and "Close ✕" buttons, the category eyebrow, the title (34 px, 700), then a definition list (Aircraft, Reg, Operator, Spot "EDDF · Frankfurt", Date, Camera, Exposure). Empty fields are left out. At the bottom: "5 of 16".
- Prev/next move within the current filtered list if the photo is in it, otherwise within all photos. Preload the neighbouring full-size images.
- Controls: ← → keys, Esc, and swiping (60 px threshold).

## 9. Data model (`src/assets/data/photos.json`)

```json
[
  {"id":"RR0012","title":"Russian Knights six-ship","story":"","ac":"Su-35S","reg":"","op":"Russian Knights",
   "cat":"Airshows","spot":"","place":"","date":"2024-08-17","camera":"Canon EOS 200D II · Sigma 150-600mm",
   "exposure":"1/1600s · f/7.1 · ISO 400 · 600mm","web":"50% 40%","phone":"65% 50%","w":2000,"h":1333,"c":"#7f8fb4","hash":"…"}
]
```
- `id`: `RR` + 4 digits, sequential, permanent (used in URLs and file names).
- `cat`: one of `SITE.categories`, or any other word (it gets its own tab automatically).
- `spot`: an ICAO code in `SITE.spots` (`EDDF`, `VOMM`), or empty, in which case `place` is free text.
- `story`: optional one-line caption, shown in the photo viewer.
- `web`, `phone`: opening slideshow per device. Empty = not shown; otherwise the CSS `object-position` used to crop the photo on that device.
- `w`, `h`: size of the full image (used for the justified layout). `c`: average colour (placeholder).
- `hash`: the first 16 characters of the original file's SHA-1, used to skip duplicate uploads.

### Settings block (`src/app/site.config.ts`)
```ts
export const SITE = {
  instagram: 'https://www.instagram.com/rocketrealm',
  email: 'mailto:jaghan2001@gmail.com',
  missionWatch: 'https://missionwatch.jaghan.com/',
  about: 'https://jaghan.com',
  categories: ['Launches', 'Airshows', 'Military', 'Civil'],
  spots: {
    EDDF: { city: 'Frankfurt', name: 'Frankfurt am Main', rwy: 'RWY 07C/25C · 07L/25R · 07R/25L · 18' },
    VOMM: { city: 'Chennai', name: 'Chennai International', rwy: 'RWY 07/25 · 12/30' }
  },
  missionWatchImage: 'assets/brand/missionwatch',   // .jpg (2400px) and -mid.jpg (1200px)
  perPage: 40,
  boardPerPage: 18,
  data: 'assets/data/photos.json'
};
```

## 10. Adding photos (ingest pipeline)

`tools/add_photos.py` (Python 3, Pillow only), for each image in `incoming/`:
1. Reads metadata, in priority order: `incoming/photos.csv` (columns `file,title,story,ac,reg,op,cat,spot,place,date,featured`), then the Lightroom XMP (`dc:title`, `dc:description`, `dc:subject` keywords). Keyword conventions: `cat:Airshows`, `spot:EDDF`, `ac:A350-1000`, `reg:A6-EOE`, `op:Emirates`, `place:…`, `featured` (web and phone slideshow), `featured:web`, `featured:phone`. The XMP description becomes `story`. A plain keyword that equals a category name or a spot code also works.
2. Reads EXIF: DateTimeOriginal → `date`; Model + LensModel → `camera`; exposure time, f-number, ISO and focal length → `exposure`.
3. Applies the EXIF orientation, then saves `src/assets/photos/full/RRxxxx.jpg` (2400 px long edge, q84, progressive), `src/assets/photos/mid/RRxxxx.jpg` (1200 px, q82; phones, hero `srcset`, backgrounds) and `src/assets/photos/thumb/RRxxxx.jpg` (640 px tall, q78). Outputs carry **no EXIF/GPS**.
4. Adds the entry to `src/assets/data/photos.json`, skips duplicates by hash, deletes the original from `incoming/` (unless `--keep`), and renames the used `photos.csv` to `*.bak`.

The GitHub Action (`.github/workflows/deploy.yml`) runs on every push to `main`. If `incoming/` holds images, it installs Pillow, runs the script and commits `src/assets/photos/`, `src/assets/data/` and `incoming/` back. Then it runs `npm ci && npm run build` and publishes `dist/rocketrealm` to the `gh-pages` branch. Owner workflow: drag the photos into `incoming/` on github.com and commit; the site redeploys automatically.

Hosting: GitHub Pages from the `gh-pages` branch, with the custom domain `rocketrealm.jaghan.com` (`src/CNAME`). Past a few thousand photos, move the photos to object storage (e.g. Cloudflare R2) and change the two path helpers `thumb()` and `full()` in `src/app/core/photo.ts`.

## 11. Quality bar / acceptance checklist

- [ ] `npm run build` passes with no errors or budget warnings, and the site loads from `ng serve` and from the built `dist/` with no console errors.
- [ ] The flap board shows 11 blank tiles immediately; all start together; each lands on its letter within about 1.5 s; steady 60 fps; the gradient runs peach → orange across columns; no photo shows through the split.
- [ ] Reduced motion shows the final state with no animation.
- [ ] With 500 test photos (duplicate the entries), the first paint loads only 40 thumbnails, scrolling loads more smoothly, and the filters respond in under 100 ms.
- [ ] The filter bar stays put while scrolling the gallery on desktop; on mobile it doesn't stick and the tabs scroll sideways.
- [ ] `/photo/RR0012` opens directly (HTTP 200 on GitHub Pages); back closes it; Copy link works on https; no `#` appears in any URL.
- [ ] The admin path is not in the repo or the bundle; `/admin` and other guesses show the home page; a token from another GitHub account is rejected.
- [ ] EDDF is listed before VOMM everywhere. No text says where Jaghan lives.
- [ ] One loud orange per screen; no "/" after the wordmark; the arc appears only inside the logo artwork.
- [ ] Text contrast ≥ 4.5:1 (mute `#8F8F89` on Tarmac passes); every control is a real `<button>`, `<a>`, `<select>` or `<input>` with labels; icon-only buttons have `aria-label`.
- [ ] Lighthouse: Performance ≥ 90, Accessibility ≥ 95 on mobile.

## 12. Open items for the owner

- Aircraft type and operator for RR0002 (vapour/delta) and RR0004 (flare release); place for RR0015 (flag jump).
- Tag existing photos with `spot` (EDDF / VOMM) and `date`, so the Spots panels and board dates fill in.
