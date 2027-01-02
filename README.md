# Which Day

A time zone converter that shows which **day** it is there, not just what time.

If it is 9:00 AM on Monday 18 January in Faisalabad, it is still Sunday in New York. The converters I compared put that in small text. Here the date is the biggest thing on the page, and the panel changes colour when the day does.

**[Open it](https://anoushahwasif.github.io/which-day/#t=2027-01-18T09:00&from=faisalabad-pk&to=new-york-us,los-angeles-us,london-gb,toronto-ca,seoul-kr,tokyo-jp,sydney-au,dubai-ae)**

![9:00 AM on Monday in Faisalabad is 11:00 PM on Sunday in New York](docs/screenshot.png)

## What it does

- Converts any date and time from 1900 to 2100 between 7,898 cities, and says "Previous day", "Same day" or "Next day". Two days apart is possible too.
- Compares up to 20 places, grouped under the date they are on.
- Shows when each place passes midnight, with a slider for the time.
- Explains times that don't exist or happen twice because of clock changes, and lets you choose.
- Says when the difference between two places will next change.
- Follows the current time, swaps places, and switches between 12 and 24 hours.
- Shows a shared link in the reader's own day and time too.
- Keeps favourites in your browser, and copies a link or plain text to send.

## Why it has its own time zone data

Browsers have a built-in copy, but it can be out of date. Cuba cancelled its clock change in late October 2026, so software with the previous release is an hour off for Havana in January 2027. This app ships the IANA 2026f release and gives the same answer on every device. [How the conversion works](docs/TIME_ZONES.md)

## Run it

Needs Node 22.

```sh
npm install
npm run dev
```

| Command | |
|---|---|
| `npm test` | Unit and page tests |
| `npm run build` then `npm run e2e` | Browser tests. First time: `npx playwright install chromium` |
| `npm run lint`, `npm run typecheck` | |
| `python scripts/check_release.py` | Is there a newer time zone release? |
| `npm run data` | Rebuild the zone table and city list (needs Python 3.12) |

## Test results

| | |
|---|---|
| Unit and page tests | 162 passing |
| Browser tests in Chromium, Firefox and WebKit | 60 passing, with accessibility checks in light and dark |
| Offsets compared with Node's own data | 486,834, all equal except the changes listed for 2026f |

They cover previous, same and next day, month and year ends, leap years (including 2100, which isn't one), clock changes, countries with several zones, and dates from 1900 to 2100.

## Structure

```
scripts/      builds the data files
src/data/     zone table and city list
src/time/     conversion and formatting
src/places/   city search
src/state/    shared links and saved places
src/ui/       the page
e2e/          browser tests
docs/         research, architecture, time zones
```

Built with React, TypeScript and Vite. [Architecture and threat model](docs/ARCHITECTURE.md) · [Comparison with other converters](docs/RESEARCH.md)

## Limitations

- **New clock changes need a new release.** Governments sometimes give only days of notice, and the data is updated by hand. The page says so if it hasn't been checked for three months.
- **Far-future dates assume today's rules.**
- **Before 1970 the records are incomplete** for some places.
- **Small towns are missing.** The list has cities over 100,000 people, over 50,000 in the US, Canada, Australia, the UK and Pakistan, and regional capitals. Pick the nearest large city in the same zone.
- English only, and it needs a connection to load.
- The script is about 240 KB compressed, mostly the city list.
- Tested in Chromium, Firefox and WebKit (Safari's engine), but not yet on a real iPhone.

## Ideas for later

- Work offline and install on a phone
- Calendar file export
- Urdu and other languages

## License

[MIT](LICENSE). City data from [GeoNames](https://www.geonames.org/), CC BY 4.0. Time zone data from [IANA](https://www.iana.org/time-zones), public domain.
