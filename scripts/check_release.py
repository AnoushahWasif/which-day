"""Fail when a newer time zone release is available than the one the app ships."""

import json
import re
import sys
import urllib.request

from build_zones import WHEEL


def fetch(url: str) -> bytes:
    with urllib.request.urlopen(url, timeout=60) as response:
        return response.read()


def main() -> None:
    ours = re.search(r"/tzdata-([\d.]+)-", WHEEL)[1]
    latest = json.loads(fetch("https://pypi.org/pypi/tzdata/json"))["info"]["version"]
    iana = fetch("https://data.iana.org/time-zones/tzdb/version").decode().strip()
    # The Python package can come out days or weeks after IANA's own release, so only the
    # package decides the result.
    print(f"The app ships tzdata {ours}. Latest: {latest}. IANA's own latest: {iana}.")
    if latest != ours:
        sys.exit("Update the data: see 'Updating the data' in docs/TIME_ZONES.md.")


if __name__ == "__main__":
    main()
