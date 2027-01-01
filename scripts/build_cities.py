"""Build the city list from GeoNames (CC BY 4.0).

GeoNames replaces these files daily, so they can't be pinned by checksum like the zone data.
The result is committed: review the diff after running this.
"""

import io
import json
import re
import unicodedata
import urllib.request
import zipfile
from collections import Counter
from pathlib import Path

SOURCE = "https://download.geonames.org/export/dump/"
DATA = Path(__file__).parent.parent / "src" / "data"
BIG = 100_000
# A lower limit where smaller cities are likely to be looked up. 50,000 everywhere would
# double the download.
BIG_IN = dict.fromkeys(("US", "CA", "AU", "GB", "PK"), 50_000)
# Parts of a city, and places that no longer exist.
SKIPPED_KINDS = {"PPLX", "PPLH", "PPLQ", "PPLW", "PPLCH"}
# Countries where people say which state or province they mean.
SHOW_REGION = {"US", "CA", "AU", "BR", "MX", "IN"}
RENAMED = {"New York City": "New York", "Washington": "Washington, D.C."}

# Inhabited places whose zone has no city over 15,000 people.
SMALL_PLACES = [
    ("Kiritimati", "", "KI", "Pacific/Kiritimati"),
    ("Kanton", "", "KI", "Pacific/Kanton"),
    ("Lord Howe Island", "New South Wales", "AU", "Australia/Lord_Howe"),
    ("Eucla", "Western Australia", "AU", "Australia/Eucla"),
    ("Chatham Islands", "", "NZ", "Pacific/Chatham"),
    ("Hanga Roa", "Easter Island", "CL", "Pacific/Easter"),
    ("Taiohae", "Marquesas Islands", "PF", "Pacific/Marquesas"),
    ("Rikitea", "Gambier Islands", "PF", "Pacific/Gambier"),
    ("Kosrae", "", "FM", "Pacific/Kosrae"),
    ("Ittoqqortoormiit", "", "GL", "America/Scoresbysund"),
    ("Fernando de Noronha", "Pernambuco", "BR", "America/Noronha"),
    ("Adak", "Alaska", "US", "America/Adak"),
    ("Iqaluit", "Nunavut", "CA", "America/Iqaluit"),
    ("Inuvik", "Northwest Territories", "CA", "America/Inuvik"),
    ("Broken Hill", "New South Wales", "AU", "Australia/Broken_Hill"),
    ("Puerto Ayora", "Galápagos", "EC", "Pacific/Galapagos"),
    ("Fakaofo", "", "TK", "Pacific/Fakaofo"),
    ("Chuuk", "", "FM", "Pacific/Chuuk"),
    ("Kwajalein", "", "MH", "Pacific/Kwajalein"),
    ("Diego Garcia", "", "IO", "Indian/Chagos"),
    ("McMurdo Station", "", "AQ", "Antarctica/McMurdo"),
]


def fetch(name: str) -> bytes:
    with urllib.request.urlopen(SOURCE + name, timeout=120) as response:
        return response.read()


def slug(text: str) -> str:
    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-")


def main() -> None:
    known = json.loads((DATA / "zones.json").read_text(encoding="utf-8"))
    zone_names = known["zones"].keys() | known["aliases"].keys()

    countries = {}
    for line in fetch("countryInfo.txt").decode().splitlines():
        if line and not line.startswith("#"):
            fields = line.split("\t")
            countries[fields[0]] = fields[4]
    regions = {}
    for line in fetch("admin1CodesASCII.txt").decode().splitlines():
        code, name, *_ = line.split("\t")
        regions[code] = name

    archive = zipfile.ZipFile(io.BytesIO(fetch("cities15000.zip")))
    rows = []
    for line in archive.read("cities15000.txt").decode().splitlines():
        f = line.split("\t")
        if f[7] in SKIPPED_KINDS:
            continue
        rows.append(
            {
                "name": RENAMED.get(f[1], f[1]),
                "ascii": f[2],
                "kind": f[7],
                "country": f[8],
                "region": regions.get(f"{f[8]}.{f[10]}", ""),
                "people": int(f[14]),
                "zone": f[17],
            }
        )
    rows.sort(key=lambda r: (-r["people"], r["country"], r["name"], r["region"]))

    covered, chosen = set(), []
    for row in rows:
        first_in_zone = (row["country"], row["zone"]) not in covered
        if (
            row["people"] >= BIG_IN.get(row["country"], BIG)
            or row["kind"] in ("PPLC", "PPLA")
            or first_in_zone
        ):
            covered.add((row["country"], row["zone"]))
            chosen.append(row)
    for name, region, country, zone in SMALL_PLACES:
        if (country, zone) not in covered:
            chosen.append(
                {"name": name, "ascii": name, "kind": "", "country": country}
                | {"region": region, "people": 0, "zone": zone}
            )

    unknown = {row["zone"] for row in chosen} - zone_names
    if unknown:
        raise SystemExit(f"GeoNames uses zones the zone table lacks: {sorted(unknown)}")

    shared = Counter((slug(r["name"]), r["country"]) for r in chosen)
    used, cities, zones = set(), [], sorted({r["zone"] for r in chosen})
    for row in chosen:
        plain = slug(row["name"]) or slug(row["ascii"])
        country = row["country"].lower()
        choices = [f"{plain}-{country}", f"{plain}-{slug(row['region'])}-{country}"]
        place_id = next((c for c in choices if c not in used), None)
        if place_id is None:
            continue  # Same name, same region: the smaller one can't be told apart on screen.
        used.add(place_id)
        told_apart = row["country"] in SHOW_REGION or shared[(plain, row["country"])] > 1
        region = row["region"] if (told_apart or not row["people"]) else ""
        if region == row["name"] or row["name"] == "Washington, D.C.":
            region = ""
        cities.append(
            [place_id, row["name"], region, row["country"], zones.index(row["zone"])]
            + [int(row["kind"] == "PPLC")]
        )

    body = {
        "countries": {c: countries[c] for c in sorted({r["country"] for r in chosen})},
        "zones": zones,
        "cities": cities,
    }
    text = json.dumps(body, ensure_ascii=False, separators=(",", ":")).replace("],[", "],\n[")
    (DATA / "cities.json").write_text(text + "\n", encoding="utf-8", newline="\n")
    print(f"{len(cities)} places, {len(zones)} zones, {len(body['countries'])} countries")


if __name__ == "__main__":
    main()
