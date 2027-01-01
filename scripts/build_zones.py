"""Turn a pinned IANA time zone release into the small table the app ships.

The browser has its own copy of this data, but how old it is depends on the device.
Python's tzdata package is the same IANA release compiled to TZif files.
"""

import hashlib
import io
import json
import struct
import sys
import urllib.request
import zipfile
from datetime import UTC, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

WHEEL = (
    "https://files.pythonhosted.org/packages/0a/66/"
    "9a06c2227fedfd4919f0eaaa8b94377d9730882a7e4f95823c9a331ab5e1/"
    "tzdata-2026.6-py2.py3-none-any.whl"
)
SHA256 = "0a10eec6e13ef16b627fabed9a5f2ba61a62b1c67f327305f4e7e412a70b4aec"
OUT = Path(__file__).parent.parent / "src" / "data" / "zones.json"

# A day either side of 1900-2100, so every local time on the edge days is covered.
START = datetime(1899, 12, 30, tzinfo=UTC)
END = datetime(2101, 1, 3, tzinfo=UTC)
EPOCH = datetime(1970, 1, 1, tzinfo=UTC)
DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz"


def download() -> bytes:
    with urllib.request.urlopen(WHEEL, timeout=60) as response:
        body = response.read()
    found = hashlib.sha256(body).hexdigest()
    if found != SHA256:
        sys.exit(f"tzdata checksum is {found}, expected {SHA256}")
    return body


def explicit_transitions(tzif: bytes) -> list[int]:
    """The 64-bit transition times listed in a TZif file (RFC 9636)."""

    def header(at: int) -> tuple[int, ...]:
        if tzif[at : at + 4] != b"TZif":
            raise ValueError("not a TZif file")
        return struct.unpack(">6l", tzif[at + 20 : at + 44])

    isut, isstd, leap, times, types, chars = header(0)
    second = 44 + times * 5 + types * 6 + chars + leap * 8 + isstd + isut
    times = header(second)[3]
    return list(struct.unpack_from(f">{times}q", tzif, second + 44))


def moment(seconds: int) -> datetime:
    # datetime.fromtimestamp refuses times before 1970 on Windows.
    return EPOCH + timedelta(seconds=seconds)


def state(zone: ZoneInfo, at: datetime) -> tuple[int, str]:
    local = at.astimezone(zone)
    offset = local.utcoffset()
    return int(offset.total_seconds()), local.tzname()


def rule_transitions(zone: ZoneInfo, after: datetime) -> list[int]:
    """Changes that come from the repeating rule at the end of the file, not from its list."""
    found = []
    at, here = after, state(zone, after)
    while at < END:
        following = at + timedelta(days=1)
        there = state(zone, following)
        if there != here:
            low, high = int(at.timestamp()), int(following.timestamp())
            while high - low > 1:
                middle = (low + high) // 2
                if state(zone, moment(middle)) == here:
                    low = middle
                else:
                    high = middle
            found.append(high)
        at, here = following, there
    return found


def base36(number: int) -> str:
    text = ""
    while number:
        number, digit = divmod(number, 36)
        text = DIGITS[digit] + text
    return text or "0"


def compile_zone(name: str, tzif: bytes) -> dict:
    zone = ZoneInfo.from_file(io.BytesIO(tzif), key=name)
    listed = explicit_transitions(tzif)
    rule_start = max(START, moment(listed[-1])) if listed else START
    times = [t for t in listed if START.timestamp() < t < END.timestamp()]
    times += [t for t in rule_transitions(zone, rule_start) if t not in times]

    types = [state(zone, START)]
    order, kept, previous = [0], [], types[0]
    for time in sorted(times):
        now = state(zone, moment(time))
        if now == previous:
            continue
        if now not in types:
            types.append(now)
        kept.append(time)
        order.append(types.index(now))
        previous = now

    steps = [b - a for a, b in zip([int(START.timestamp()), *kept], kept, strict=False)]
    return {
        "types": [[offset, name] for offset, name in types],
        "order": "".join(DIGITS[i] for i in order),
        "steps": " ".join(base36(s) for s in steps),
    }


def main() -> None:
    wheel = zipfile.ZipFile(io.BytesIO(download()))
    release = wheel.read("tzdata/zoneinfo/tzdata.zi").split(b"\n", 1)[0].decode().split()[-1]
    names = wheel.read("tzdata/zones").decode().split()

    zones, aliases, seen = {}, {}, {}
    for name in sorted(names):
        tzif = wheel.read(f"tzdata/zoneinfo/{name}")
        if tzif in seen:
            aliases[name] = seen[tzif]
            continue
        seen[tzif] = name
        zones[name] = compile_zone(name, tzif)

    table = {"release": release, "start": int(START.timestamp()), "zones": zones}
    table["aliases"] = aliases
    OUT.write_text(json.dumps(table, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    print(f"{release}: {len(zones)} zones, {len(aliases)} aliases, {OUT.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
