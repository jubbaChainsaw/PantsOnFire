#!/usr/bin/env python3
"""Choose Wikimedia CC0, public-domain, or CC BY photos for mashup-core-v1.

Downloads 640px thumbnails (Wikimedia asks clients not to pull originals),
cuts subjects and props out with rembg, and writes the Task 21 import spec.
"""
import io
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image
from rembg import new_session, remove

ROOT = Path(__file__).resolve().parents[2]
CATALOG = ROOT / "tools/mashup-art/catalog.json"
SPEC = ROOT / "tools/mashup-layer-import/mashup-core-v1.spec.json"
LAYERS = ROOT / "public/assets/graphic-packs/mashup/mashup-core-v1/layers"
CHOSEN = ROOT / "tools/mashup-layer-import/mashup-core-v1.chosen.json"
UA = "PantsOnFireLayerImporter/1.0 (contact: repo owner; thumbnail survey)"
SKIP = re.compile(
    r"\b(person|people|crowd|cosplay|logo|flag|banner|diagram|icon|portrait|soldier|"
    r"woman|child|children|boy|girl|\bman\b|\bmen\b|selfie|wedding|monopoly|nike|adidas|"
    r"coca|disney|pokemon|mickey|trademark|font awesome|noun project|restaurant|mall|"
    r"cosplayer|train|speeder|car\b|automobile|rambler|screenshot|browser|software|"
    r"website|interface|gnome\.org|meta ai|anatomical|contents|lifecycle|"
    r"distribution|artificial|baby|astronaut|prince|poster|astaire|festival|"
    r"\bfest\b|fur skin|ewer|nectar|lake|sketch|weekly|recorder|lemonade|"
    r"\bbar\b|koch|charles|hollow horn|brer|parade|fragment|handle of)\b",
    re.I,
)
QUERIES = {
    "sb-dinosaur": ['intitle:dinosaur filetype:bitmap', 'intitle:triceratops filetype:bitmap'],
    "sb-penguin": ['intitle:penguin filetype:bitmap'],
    "sb-octopus": ['intitle:octopus filetype:bitmap'],
    "sb-robot": ['intitle:"toy robot" filetype:bitmap', 'intitle:robot filetype:bitmap'],
    "sb-gnome": ['intitle:"ceramic gnome" filetype:bitmap', 'intitle:"lawn gnome" filetype:bitmap'],
    "sb-sloth": ['intitle:"three-toed sloth" filetype:bitmap', 'intitle:sloth filetype:bitmap -vibes -cartoon'],
    "sb-goose": ['intitle:goose filetype:bitmap'],
    "sb-flamingo": ['intitle:flamingo filetype:bitmap'],
    "sb-tortoise": ['intitle:tortoise filetype:bitmap'],
    "sb-snowman": ['intitle:"snowman" filetype:bitmap carrot', 'intitle:snowman filetype:bitmap'],
    "sb-cactus": ['intitle:saguaro filetype:bitmap', 'intitle:"barrel cactus" filetype:bitmap'],
    "sb-owl": ['intitle:owl filetype:bitmap'],
    "sb-llama": ['intitle:llama filetype:bitmap'],
    "sb-crab": ['intitle:"shore crab" filetype:bitmap', 'intitle:carcinus filetype:bitmap'],
    "sb-frog": ['intitle:"tree frog" filetype:bitmap', 'intitle:"green frog" filetype:bitmap'],
    "sb-cat": ['intitle:"domestic cat" filetype:bitmap', 'intitle:cat filetype:bitmap'],
    "sb-fish": ['intitle:goldfish filetype:bitmap', 'intitle:fish filetype:bitmap'],
    "sb-mouse": ['intitle:mouse filetype:bitmap'],
    "sb-elephant": ['intitle:"african elephant" filetype:bitmap -ewer -spout'],
    "sb-bear": ['intitle:"brown bear" filetype:bitmap', 'intitle:bear filetype:bitmap'],
    "sb-fox": ['intitle:"red fox" filetype:bitmap', 'intitle:fox filetype:bitmap'],
    "sb-rabbit": ['intitle:rabbit filetype:bitmap'],
    "sb-duck": ['intitle:mallard filetype:bitmap', 'intitle:duck filetype:bitmap'],
    "sb-snail": ['intitle:"helix pomatia" filetype:bitmap', 'intitle:"garden snail" filetype:bitmap'],
    "sb-bee": ['intitle:"honey bee" filetype:bitmap', 'intitle:bumblebee filetype:bitmap'],
    "sb-whale": ['intitle:whale filetype:bitmap -skeleton'],
    "sb-parrot": ['intitle:macaw filetype:bitmap', 'intitle:parrot filetype:bitmap'],
    "sb-hedgehog": ['intitle:"european hedgehog" filetype:bitmap', 'intitle:hedgehog filetype:bitmap -met'],
    "sb-seal": ['intitle:"harbor seal" filetype:bitmap', 'intitle:seal filetype:bitmap'],
    "sb-panda": ['intitle:"ailuropoda" filetype:bitmap', 'intitle:"giant panda" filetype:bitmap'],
    "ct-custard": ['intitle:custard filetype:bitmap', 'intitle:bowl filetype:bitmap'],
    "ct-bathtub": ['intitle:bathtub filetype:bitmap', 'intitle:bath filetype:bitmap'],
    "ct-trolley": ['intitle:"shopping cart" filetype:bitmap', 'intitle:"shopping trolley" filetype:bitmap'],
    "ct-teacup": ['intitle:teacup filetype:bitmap'],
    "ct-boot": ['intitle:"rubber boot" filetype:bitmap', 'intitle:gumboot filetype:bitmap', 'intitle:"rain boot" filetype:bitmap'],
    "ct-barrow": ['intitle:wheelbarrow filetype:bitmap'],
    "ct-pool": ['intitle:"paddling pool" filetype:bitmap', 'intitle:"inflatable pool" filetype:bitmap'],
    "ct-shoe": ['intitle:shoe filetype:bitmap'],
    "ct-box": ['intitle:"cardboard box" filetype:bitmap'],
    "ct-basket": ['intitle:"wicker basket" filetype:bitmap', 'intitle:basket filetype:bitmap'],
    "ct-pot": ['intitle:flowerpot filetype:bitmap', 'intitle:"flower pot" filetype:bitmap'],
    "ct-bucket": ['intitle:bucket filetype:bitmap'],
    "ct-nest": ['intitle:"bird nest" filetype:bitmap', 'intitle:nest filetype:bitmap'],
    "ct-case": ['intitle:suitcase filetype:bitmap'],
    "ct-canoe": ['intitle:canoe filetype:bitmap'],
    "ct-hammock": ['intitle:hammock filetype:bitmap'],
    "ct-tank": ['intitle:aquarium filetype:bitmap'],
    "ct-picnic": ['intitle:"picnic basket" filetype:bitmap'],
    "ct-pan": ['intitle:saucepan filetype:bitmap', 'intitle:"cooking pot" filetype:bitmap'],
    "ct-tub": ['intitle:washtub filetype:bitmap', 'intitle:"wooden tub" filetype:bitmap', 'intitle:tub filetype:bitmap'],
    "hw-top-hat": ['intitle:"top hat" filetype:bitmap'],
    "hw-crown": ['intitle:crown filetype:bitmap'],
    "hw-cone": ['intitle:"traffic cone" filetype:bitmap'],
    "hw-party": ['intitle:"party hat" filetype:bitmap'],
    "hw-cosy": ['intitle:"tea cosy" filetype:bitmap', 'intitle:"tea cozy" filetype:bitmap'],
    "hw-sun": ['intitle:"sun hat" filetype:bitmap', 'intitle:"straw hat" filetype:bitmap'],
    "hw-bobble": ['intitle:"knit cap" filetype:bitmap', 'intitle:beanie filetype:bitmap'],
    "hw-chef": ['intitle:toque filetype:bitmap', 'intitle:"chef\'s hat" filetype:bitmap'],
    "hw-swim": ['intitle:"swim cap" filetype:bitmap', 'intitle:"swimming cap" filetype:bitmap'],
    "hw-flowers": ['intitle:"flower wreath" filetype:bitmap', 'intitle:"floral crown" filetype:bitmap'],
    "hw-beret": ['intitle:beret filetype:bitmap'],
    "hw-lamp": ['intitle:lampshade filetype:bitmap'],
    "hw-colander": ['intitle:colander filetype:bitmap'],
    "hw-boat": ['intitle:"paper boat" filetype:bitmap', 'intitle:origami filetype:bitmap'],
    "hw-propeller": ['intitle:"stocking cap" filetype:bitmap', 'intitle:"wool cap" filetype:bitmap'],
    "hw-nightcap": ['intitle:nightcap filetype:bitmap'],
    "hw-hardhat": ['intitle:"hard hat" filetype:bitmap', 'intitle:"safety helmet" filetype:bitmap'],
    "hw-bowler": ['intitle:"bowler hat" filetype:bitmap'],
    "hw-mortar": ['intitle:mortarboard filetype:bitmap', 'intitle:"graduation cap" filetype:bitmap'],
    "hw-shower": ['intitle:"shower cap" filetype:bitmap'],
    "hd-trumpet": ['intitle:trumpet filetype:bitmap'],
    "hd-duck": ['intitle:"rubber duck" filetype:bitmap'],
    "hd-balloon": ['intitle:balloon filetype:bitmap'],
    "hd-baguette": ['intitle:baguette filetype:bitmap'],
    "hd-can": ['intitle:"watering can" filetype:bitmap'],
    "hd-kite": ['intitle:kite filetype:bitmap'],
    "hd-brolly": ['intitle:umbrella filetype:bitmap'],
    "hd-duster": ['intitle:"feather duster" filetype:bitmap'],
    "hd-spoon": ['intitle:spoon filetype:bitmap'],
    "hd-lolly": ['intitle:lollipop filetype:bitmap', 'intitle:"candy apple" filetype:bitmap'],
    "hd-brush": ['intitle:toothbrush filetype:bitmap'],
    "hd-racket": ['intitle:"tennis racket" filetype:bitmap', 'intitle:"tennis racquet" filetype:bitmap'],
    "hd-book": ['intitle:book filetype:bitmap'],
    "hd-flower": ['intitle:rose filetype:bitmap', 'intitle:flower filetype:bitmap'],
    "hd-lantern": ['intitle:lantern filetype:bitmap'],
    "hd-mug": ['intitle:mug filetype:bitmap'],
    "hd-maraca": ['intitle:maraca filetype:bitmap'],
    "hd-scope": ['intitle:spyglass filetype:bitmap', 'intitle:"brass telescope" filetype:bitmap'],
    "hd-pillow": ['intitle:pillow filetype:bitmap'],
    "hd-broom": ['intitle:"straw broom" filetype:bitmap', 'intitle:broom filetype:bitmap -madison'],
    "bg-moon": ['intitle:"lunar landscape" filetype:bitmap', 'intitle:"moon surface" filetype:bitmap'],
    "bg-beach": ['intitle:beach filetype:bitmap'],
    "bg-carpark": ['intitle:"parking lot" filetype:bitmap', 'intitle:carpark filetype:bitmap'],
    "bg-library": ['intitle:library filetype:bitmap'],
    "bg-bowling": ['intitle:"bowling alley" filetype:bitmap', 'intitle:"bowling lane" filetype:bitmap'],
    "bg-forest": ['intitle:"snowy forest" filetype:bitmap', 'intitle:forest filetype:bitmap'],
    "bg-kitchen": ['intitle:"kitchen interior" filetype:bitmap'],
    "bg-jungle": ['intitle:rainforest filetype:bitmap -advertisement'],
    "bg-snow": ['intitle:"snowy landscape" filetype:bitmap', 'intitle:snowfield filetype:bitmap'],
    "bg-courtyard": ['intitle:courtyard filetype:bitmap'],
    "bg-sea": ['intitle:"coral reef" filetype:bitmap -map -chart'],
    "bg-picnic": ['intitle:meadow filetype:bitmap', 'intitle:prairie filetype:bitmap'],
}
NEED = {
    "sb-dinosaur": r"dinosaur|triceratops|tyrannosaurus",
    "sb-cactus": r"cactus",
    "sb-panda": r"giant panda|ailuropoda",
    "sb-whale": r"whale",
    "sb-bee": r"bee|bumble",
    "sb-llama": r"\bllama\b",
    "ct-boot": r"boot|gumboot|wellington",
    "ct-trolley": r"cart|trolley",
    "ct-pool": r"pool",
    "ct-box": r"box",
    "ct-tank": r"aquarium|fish tank",
    "ct-picnic": r"basket",
    "ct-tub": r"tub|washtub",
    "hw-cone": r"cone",
    "hw-cosy": r"cosy|cozy|tea",
    "hw-swim": r"swim",
    "hw-boat": r"boat|origami|paper",
    "hw-hardhat": r"hat|helmet",
    "hw-shower": r"shower|cap",
    "hd-duck": r"duck",
    "hd-brolly": r"umbrella",
    "bg-moon": r"moon|lunar",
    "bg-carpark": r"parking|car park|carpark",
    "bg-bowling": r"bowl",
    "bg-sea": r"reef|underwater|ocean|sea",
}


def plain(value):
    text = re.sub(r"<[^>]+>", " ", str(value or ""))
    return re.sub(r"\s+", " ", text).strip()


def get_json(url):
    request = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(request, timeout=40) as response:
        return json.load(response)


def search(query):
    qs = urllib.parse.urlencode({
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrsearch": query,
        "gsrnamespace": "6",
        "gsrlimit": "20",
        "prop": "imageinfo",
        "iiprop": "url|mime|size|extmetadata",
        "iiurlwidth": "960",
    })
    data = get_json(f"https://commons.wikimedia.org/w/api.php?{qs}")
    time.sleep(0.35)
    return list((data.get("query") or {}).get("pages", {}).values())


def license_of(meta):
    short = plain((meta.get("LicenseShortName") or {}).get("value")).lower()
    if any(token in short for token in ("share", "-sa", "nc", "nd", "noncommercial")):
        return None
    if "cc0" in short or "cc-zero" in short or "zero" in short:
        return "cc0", "CC0 1.0", "https://creativecommons.org/publicdomain/zero/1.0/"
    if "public domain" in short:
        return "public-domain", "Public domain", (meta.get("LicenseUrl") or {}).get("value") or "https://creativecommons.org/publicdomain/mark/1.0/"
    if short.startswith("cc by"):
        url = (meta.get("LicenseUrl") or {}).get("value") or "https://creativecommons.org/licenses/by/4.0/"
        return "cc-by", plain((meta.get("LicenseShortName") or {}).get("value")), url
    return None


def download(url):
    request = urllib.request.Request(url, headers={"User-Agent": UA})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                return response.read()
        except Exception as error:
            if "429" in str(error) and attempt < 3:
                time.sleep(20 * (attempt + 1))
                continue
            raise
    raise RuntimeError("download failed")


def save_cutout(raw, dest, wide_ok=False):
    image = Image.open(io.BytesIO(raw)).convert("RGB")
    image.thumbnail((720, 720))
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=85)
    cut = remove(buffer.getvalue(), session=SESSION)
    out = Image.open(io.BytesIO(cut)).convert("RGBA")
    alpha = np.array(out)[:, :, 3]
    fraction = float((alpha > 16).mean())
    if fraction < 0.04 or fraction > 0.92:
        raise RuntimeError(f"bad cutout coverage {fraction:.2f}")
    bbox = out.getbbox()
    if not bbox:
        raise RuntimeError("empty cutout")
    out = out.crop(bbox)
    aspect = out.width / max(out.height, 1)
    limit = 2.8 if wide_ok else 1.45
    if aspect > limit or aspect < 0.28:
        raise RuntimeError(f"cutout aspect {aspect:.2f}")
    out.thumbnail((720, 720))
    if max(out.size) < 512:
        scale = 512 / max(out.size)
        out = out.resize((max(512, round(out.width * scale)), max(1, round(out.height * scale))), Image.Resampling.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    trial = io.BytesIO()
    out.save(trial, format="PNG", optimize=True)
    if trial.tell() > 400 * 1024:
        smaller = out.copy()
        smaller.thumbnail((560, 560))
        if max(smaller.size) < 512:
            raise RuntimeError(f"cutout too large {trial.tell()}")
        trial = io.BytesIO()
        smaller.save(trial, format="PNG", optimize=True)
        out = smaller
    if not (2048 <= trial.tell() <= 400 * 1024) or max(out.size) < 512:
        raise RuntimeError(f"cutout size {trial.tell()} {out.size}")
    dest.write_bytes(trial.getvalue())


def save_front(back_path, dest):
    image = Image.open(back_path).convert("RGBA")
    array = np.array(image)
    rows = np.where(array[:, :, 3].max(axis=1) > 16)[0]
    if len(rows) < 8:
        raise RuntimeError("no rim")
    cut = int(rows[0] + (rows[-1] - rows[0]) * 0.38)
    array[cut:, :, 3] = 0
    Image.fromarray(array).save(dest, format="PNG", optimize=True)


def save_background(raw, dest):
    image = Image.open(io.BytesIO(raw)).convert("RGB")
    width = 1600
    height = max(900, round(width * image.height / image.width))
    image = image.resize((width, height), Image.Resampling.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    for quality in (80, 68, 56):
        buffer = io.BytesIO()
        image.save(buffer, format="JPEG", quality=quality, optimize=True)
        if 8 * 1024 <= buffer.tell() <= 800 * 1024:
            dest.write_bytes(buffer.getvalue())
            return
    raise RuntimeError("background byte size out of range")


def fields_from(page, meta, license_type, license_name, license_url, background):
    creator = plain((meta.get("Artist") or {}).get("value")) or "Wikimedia Commons contributor"
    note = "Resized from a Wikimedia thumbnail."
    if not background:
        note = "Background removed locally with rembg and resized from a Wikimedia thumbnail. Modified from the original."
    attribution = f"{creator}, {license_name}. {note}" if license_type == "cc-by" else None
    title = page["title"]
    return {
        "provider": "wikimedia",
        "providerId": title.replace("File:", "", 1),
        "contributor": creator[:180],
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_")),
        "license": license_name,
        "licenseUrl": license_url if str(license_url).startswith("http") else "https://creativecommons.org/licenses/by/4.0/",
        "licenseType": license_type,
        "subjectRights": "none",
        "attributionRequired": license_type == "cc-by",
        "attributionText": attribution,
        "rightsNotes": note,
        "downloadUrl": None,
        "title": title,
    }


PINNED = {
    "sb-gnome": "File:Garden gnome 01050.jpg",
    "hw-chef": "File:Toque MET 1984.285.2 F.jpg",
    "hw-flowers": "File:Olive-wreath-10.jpg",
    "hw-bobble": "File:Madeira - Machico - typical bobble hat (32761530723).jpg",
    "hw-propeller": "File:Military hat with pom-pom (34820074122).jpg",
    "hd-lolly": "File:Strawberry and Vanilla Flavored Lollipop on a Napkin.jpg",
    "bg-jungle": "File:Chiapas Rainforest crop.jpg",
    "bg-picnic": "File:Desna river Vinn meadow 2019 G01.jpg",
    "hw-top-hat": "File:Top hat MET DT7973.jpg",
}


def page_by_title(title):
    qs = urllib.parse.urlencode({
        "action": "query",
        "format": "json",
        "titles": title,
        "prop": "imageinfo",
        "iiprop": "url|mime|size|extmetadata",
        "iiurlwidth": "960",
    })
    data = get_json(f"https://commons.wikimedia.org/w/api.php?{qs}")
    return next(iter((data.get("query") or {}).get("pages", {}).values()))


def choose(entry_id, slot):
    background = slot == "background"
    if entry_id in PINNED:
        page = page_by_title(PINNED[entry_id])
        info = (page.get("imageinfo") or [{}])[0]
        parsed = license_of(info.get("extmetadata") or {})
        thumb = info.get("thumburl") or ""
        if parsed and thumb.startswith("https://"):
            raw = download(thumb)
            time.sleep(1.2)
            if background:
                save_background(raw, LAYERS / f"{entry_id}.jpg")
            else:
                save_cutout(raw, LAYERS / f"{entry_id}.png", wide_ok=slot != "subject")
            record = fields_from(page, info.get("extmetadata") or {}, *parsed, background)
            record["downloadUrl"] = thumb
            print(f"OK {entry_id} {record['licenseType']} {page.get('title','')[:80]}", flush=True)
            return record
    need = re.compile(NEED.get(entry_id, entry_id.split("-", 1)[-1].replace("-", " ")), re.I)
    for query in QUERIES[entry_id]:
        try:
            pages = search(query)
        except Exception as error:
            print(f"  search failed {entry_id}: {error}", flush=True)
            continue
        ranked = []
        for page in pages:
            title = page.get("title") or ""
            if len(title.split()) > 8 or not need.search(title) or SKIP.search(title):
                continue
            info = (page.get("imageinfo") or [{}])[0]
            parsed = license_of(info.get("extmetadata") or {})
            thumb = info.get("thumburl") or ""
            if not parsed or not thumb.startswith("https://"):
                continue
            if info.get("mime") not in {"image/jpeg", "image/png", "image/webp"}:
                continue
            ranked.append((len(title), page, info, parsed, thumb))
        ranked.sort(key=lambda item: item[0])
        for _, page, info, parsed, thumb in ranked[:8]:
            title = page.get("title") or ""
            try:
                raw = download(thumb)
                time.sleep(1.2)
                if background:
                    save_background(raw, LAYERS / f"{entry_id}.jpg")
                else:
                    save_cutout(raw, LAYERS / f"{entry_id}.png", wide_ok=slot != "subject")
                    if slot == "container":
                        save_front(LAYERS / f"{entry_id}.png", LAYERS / f"{entry_id}-front.png")
                record = fields_from(page, info.get("extmetadata") or {}, *parsed, background)
                record["downloadUrl"] = thumb
                print(f"OK {entry_id} {record['licenseType']} {title[:80]}", flush=True)
                return record
            except Exception as error:
                print(f"  skip {entry_id} {title[:60]}: {error}", flush=True)
    print(f"MISS {entry_id}", flush=True)
    return None


def main():
    global SESSION
    SESSION = new_session("u2net")
    catalog = json.loads(CATALOG.read_text())
    items = [item for slot in ("subjects", "containers", "headwear", "held", "backgrounds") for item in catalog[slot]]
    LAYERS.mkdir(parents=True, exist_ok=True)
    chosen = {}
    if CHOSEN.exists():
        chosen = json.loads(CHOSEN.read_text())
    for item in items:
        if item["entryId"] in chosen and chosen[item["entryId"]].get("v") == 2:
            print(f"KEEP {item['entryId']}", flush=True)
            continue
        record = choose(item["entryId"], item["slot"])
        if not record:
            continue
        record["v"] = 2
        chosen[item["entryId"]] = record
        CHOSEN.write_text(json.dumps(chosen, indent=2) + "\n")
        spec_entries = []
        for entry_id, fields in chosen.items():
            if fields.get("v") != 2:
                continue
            source = {key: value for key, value in fields.items() if key not in {"downloadUrl", "title", "v"} and value is not None}
            spec_entries.append({"entryId": entry_id, "downloadUrl": fields["downloadUrl"], "source": source})
        SPEC.write_text(json.dumps({"packId": "mashup-core-v1", "entries": spec_entries}, indent=2) + "\n")
    print("chosen", sum(1 for value in chosen.values() if value.get("v") == 2), "of", len(items), flush=True)


if __name__ == "__main__":
    main()
