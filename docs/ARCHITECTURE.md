# Architecture

A static page. There is no server, account, analytics or request to anyone else once it has loaded.

```mermaid
flowchart LR
  iana[IANA 2026f<br>pinned, SHA-256] --> bz[build_zones.py] --> zones[(zones.json)]
  geo[GeoNames] --> bc[build_cities.py] --> cities[(cities.json)]
  zones --> zt[time/zoneTable<br>offset at a moment]
  zt --> cv[time/convert<br>local time to moment and back]
  cities --> pl[places<br>search]
  link[Address bar] <--> st[state/link]
  ls[(Browser storage)] <--> sv[state/saved]
  cv & pl & st & sv --> uc[ui/useConverter] --> page[Page]
```

The two scripts are run by hand and their output is committed. Everything to the right of the files runs in the browser.

## Requirements

- Show the destination's date, weekday, time, day shift and difference, and update them on every edit.
- Compare up to 20 places, grouped by date.
- Be right for 1900 to 2100, including skipped and repeated hours.
- Give everyone who opens the same link the same answer.
- Never leave an old answer next to an invalid date or time.
- Work from 320 px wide, by keyboard, and with a screen reader.

## Decisions

1. **Ship the time zone data.** The browser's copy costs nothing to download, but it is only as new as the device. See [TIME_ZONES.md](TIME_ZONES.md).
2. **Cities, not zones or countries.** People know "New York", not `America/New_York`. Typing a country with several zones asks for a city.
3. **Links store the typed time and source city, not the moment.** If a government changes its clocks, "4 PM in Faisalabad" should still mean 4 PM in Faisalabad.
4. **A skipped time moves forward; a repeated one means the first.** That is also what the JavaScript date standard does by default. The page says so both times.
5. **Opening a link doesn't save it.** Your own places come back next time unless you edit the ones in the link.
6. **A shared link also shows the reader's own time.** It comes from the device's zone and is left out when one of the two main places already has the same time.
7. **React and plain CSS.** The one date library is a polyfill for a web standard, so it can be dropped when every browser has it.

## Threats (STRIDE)

| | Risk | Answer |
|---|---|---|
| Spoofing | Someone edits a link before passing it on | Can't be detected. The page shows the full date, time and city it is converting from |
| Tampering | A changed data download | Zone data is checked by SHA-256, and CI rebuilds it. City data has no checksum, so its diff is reviewed |
| Repudiation | Not relevant, nothing is recorded | |
| Information disclosure | Links say where people are | The details are after `#`, which browsers don't send to the server. Favourites stay in the browser |
| Denial of service | A link with thousands of places | Cut off at 20 |
| Elevation of privilege | Script in a link or city name | Links only select known cities. React escapes text, and the content security policy allows only the site's own scripts |
