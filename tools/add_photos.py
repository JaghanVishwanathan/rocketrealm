#!/usr/bin/env python3
"""
RocketRealm: add new photos to the site.

  1. Drop exported JPEGs into  incoming/
  2. Run:  python tools/add_photos.py
     (or let the GitHub Action run it for you on every upload)

For each photo it:
  * reads the details (title, aircraft, category, spot...) from, in order:
      - incoming/photos.csv  (optional spreadsheet, one row per filename)
      - the photo's own Lightroom metadata (Title, Caption as the story, Keywords)
  * reads date, camera, lens and exposure from EXIF
  * saves a thumbnail, a 1200px and a 2400px version (GPS and other EXIF removed)
  * adds an entry to src/assets/data/photos.json, the file the site reads
  * removes the original from incoming/ (use --keep to keep it)

Lightroom keyword conventions (add as normal keywords):
  cat:Airshows   spot:EDDF   ac:A350-1000   reg:A6-EOE   op:Emirates   place:Aero India
  featured (opening slideshow on web and phone), featured:web or featured:phone (one of them)
A plain keyword that matches a category (Launches, Airshows, Military, Civil)
or a spot code (EDDF, VOMM) works too.

Only needs Pillow:  pip install pillow
"""
import argparse, csv, datetime, hashlib, json, os, re, shutil, sys
from fractions import Fraction

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit("Pillow is missing. Install it with:  pip install pillow")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INCOMING = os.path.join(ROOT, "incoming")
ASSETS = os.path.join(ROOT, "src", "assets")
THUMB_DIR = os.path.join(ASSETS, "photos", "thumb")
FULL_DIR = os.path.join(ASSETS, "photos", "full")
MID_DIR = os.path.join(ASSETS, "photos", "mid")
DATA = os.path.join(ASSETS, "data", "photos.json")

CATEGORIES = ["Launches", "Airshows", "Military", "Civil"]
SPOTS = ["EDDF", "VOMM"]
THUMB_H = 640          # thumbnail height in px (gallery rows are ~320px, so 2x for sharp screens)
FULL_LONG = 2400       # longest side of the large version
MID_LONG = 1200        # longest side of the medium version (phones, backgrounds)
CENTER = "50% 50%"     # default slideshow crop alignment
EXTS = (".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff")


def load_db():
    if not os.path.exists(DATA):
        return []
    with open(DATA, encoding="utf-8") as f:
        return json.load(f)


def save_db(db):
    os.makedirs(os.path.dirname(DATA), exist_ok=True)
    body = ",\n".join("  " + json.dumps(p, ensure_ascii=False) for p in db)
    with open(DATA, "w", encoding="utf-8", newline="\n") as f:
        f.write("[\n" + body + "\n]\n")


def read_csv():
    path = os.path.join(INCOMING, "photos.csv")
    rows = {}
    if os.path.exists(path):
        with open(path, newline="", encoding="utf-8-sig") as f:
            for r in csv.DictReader(f):
                r = {k.strip().lower(): (v or "").strip() for k, v in r.items() if k}
                if r.get("file"):
                    rows[r["file"]] = r
    return rows


def read_xmp(path):
    """Pull Title, Caption and Keywords out of the XMP block Lightroom writes."""
    raw = open(path, "rb").read()
    s, e = raw.find(b"<x:xmpmeta"), raw.find(b"</x:xmpmeta>")
    if s < 0 or e < 0:
        return {}
    x = raw[s:e].decode("utf-8", "ignore")

    def alt(tag):
        m = re.search(rf"<dc:{tag}>.*?<rdf:li[^>]*>(.*?)</rdf:li>", x, re.S)
        return m.group(1).strip() if m else ""

    kw = []
    m = re.search(r"<dc:subject>(.*?)</dc:subject>", x, re.S)
    if m:
        kw = [k.strip() for k in re.findall(r"<rdf:li[^>]*>(.*?)</rdf:li>", m.group(1), re.S)]
    return {"title": alt("title"), "caption": alt("description"), "keywords": kw}


def from_keywords(kws):
    out = {}
    for k in kws:
        low = k.lower()
        if ":" in k:
            key, val = k.split(":", 1)
            key = key.strip().lower()
            if key in ("cat", "spot", "ac", "reg", "op", "place"):
                out[key] = val.strip()
            elif key == "featured":
                out["featured"] = val.strip().lower()
        elif low == "featured":
            out["featured"] = "yes"
        else:
            for c in CATEGORIES:
                if low == c.lower():
                    out.setdefault("cat", c)
            if k.upper() in SPOTS:
                out.setdefault("spot", k.upper())
    return out


def ratio(v):
    try:
        return Fraction(v.numerator, v.denominator) if hasattr(v, "numerator") else Fraction(v).limit_denominator(10000)
    except Exception:
        return None


def read_exif(im):
    ex = im.getexif()
    sub = ex.get_ifd(0x8769) if ex else {}
    info = {}
    dt = sub.get(36867) or ex.get(306)
    if dt:
        try:
            info["date"] = datetime.datetime.strptime(str(dt)[:19], "%Y:%m:%d %H:%M:%S").date().isoformat()
        except ValueError:
            pass
    body = str(ex.get(272, "")).strip()
    lens = str(sub.get(42036, "")).strip()
    info["camera"] = " · ".join(x for x in (body, lens) if x)
    parts = []
    t = ratio(sub.get(33434)) if sub.get(33434) else None
    if t:
        parts.append(f"1/{round(1 / t)}s" if t < 1 else f"{float(t):g}s")
    fn = ratio(sub.get(33437)) if sub.get(33437) else None
    if fn:
        parts.append(f"f/{float(fn):g}")
    iso = sub.get(34855)
    if iso:
        parts.append(f"ISO {iso if not isinstance(iso, tuple) else iso[0]}")
    fl = ratio(sub.get(37386)) if sub.get(37386) else None
    if fl:
        parts.append(f"{float(fl):g}mm")
    info["exposure"] = " · ".join(parts)
    return info


def avg_color(im):
    c = im.convert("RGB").resize((1, 1), Image.LANCZOS).getpixel((0, 0))
    return "#%02x%02x%02x" % c


def main():
    ap = argparse.ArgumentParser(description="Add photos from incoming/ to the site.")
    ap.add_argument("--keep", action="store_true", help="keep originals in incoming/ after processing")
    args = ap.parse_args()

    os.makedirs(INCOMING, exist_ok=True)
    os.makedirs(THUMB_DIR, exist_ok=True)
    os.makedirs(FULL_DIR, exist_ok=True)
    os.makedirs(MID_DIR, exist_ok=True)
    db = load_db()
    seen = {p.get("hash") for p in db}
    rows = read_csv()
    files = sorted(f for f in os.listdir(INCOMING) if f.lower().endswith(EXTS))
    if not files:
        print("Nothing in incoming/.")
        return
    n = max([int(p["id"][2:]) for p in db if p.get("id", "").startswith("RR")] + [0])
    added = 0
    for name in files:
        path = os.path.join(INCOMING, name)
        h = hashlib.sha1(open(path, "rb").read()).hexdigest()[:16]
        if h in seen:
            print(f"skip   {name} (already on the site)")
            if not args.keep:
                os.remove(path)
            continue
        im = Image.open(path)
        exif = read_exif(im)
        im = ImageOps.exif_transpose(im).convert("RGB")
        xmp = read_xmp(path)
        meta = from_keywords(xmp.get("keywords", []))
        row = rows.get(name, {})

        def pick(key, *alts, default=""):
            for v in (row.get(key), *alts, meta.get(key)):
                if v:
                    return v
            return default

        n += 1
        pid = f"RR{n:04d}"
        cat = pick("cat", default="Civil")
        cat = next((c for c in CATEGORIES if c.lower() == cat.lower()), cat)
        full = im.copy()
        full.thumbnail((FULL_LONG, FULL_LONG), Image.LANCZOS)
        full.save(os.path.join(FULL_DIR, pid + ".jpg"), quality=84, optimize=True, progressive=True)
        md = im.copy()
        md.thumbnail((MID_LONG, MID_LONG), Image.LANCZOS)
        md.save(os.path.join(MID_DIR, pid + ".jpg"), quality=82, optimize=True, progressive=True)
        th = im.copy()
        th.thumbnail((THUMB_H * 4, THUMB_H), Image.LANCZOS)
        th.save(os.path.join(THUMB_DIR, pid + ".jpg"), quality=78, optimize=True, progressive=True)
        feat = (row.get("featured") or meta.get("featured", "")).lower()
        both = feat in ("yes", "y", "true", "1", "both")
        entry = {
            "id": pid,
            "title": pick("title", xmp.get("title"), default=os.path.splitext(name)[0].replace("_", " ")),
            "story": pick("story", xmp.get("caption")),
            "ac": pick("ac"), "reg": pick("reg"), "op": pick("op"),
            "cat": cat, "spot": pick("spot").upper(), "place": pick("place"),
            "date": row.get("date") or exif.get("date", ""),
            "camera": exif.get("camera", ""), "exposure": exif.get("exposure", ""),
            "web": CENTER if both or feat == "web" else "",
            "phone": CENTER if both or feat == "phone" else "",
            "w": full.width, "h": full.height, "c": avg_color(th), "hash": h,
        }
        db.append(entry)
        seen.add(h)
        added += 1
        print(f"added  {pid}  {name}  ->  {entry['title']}  [{entry['cat']}{' · ' + entry['spot'] if entry['spot'] else ''}]")
        if not args.keep:
            os.remove(path)
    if not args.keep and os.path.exists(os.path.join(INCOMING, "photos.csv")) and added:
        shutil.move(os.path.join(INCOMING, "photos.csv"),
                    os.path.join(INCOMING, f"photos-done-{datetime.date.today().isoformat()}.csv.bak"))
    save_db(db)
    print(f"\n{added} new photo(s). {len(db)} on the site.")


if __name__ == "__main__":
    main()
