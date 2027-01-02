# How the conversion works

## The steps

1. The typed date and time are a *local* time: what a clock on the wall says. On its own that isn't a moment in time yet.
2. The source city gives an IANA zone such as `Asia/Karachi`. The zone's history says how far its clocks were from UTC on that date, which turns the local time into one exact moment.
3. Each destination zone gives its own offset at that same moment. Adding it gives the destination's local date and time.
4. The two calendar dates are compared. The result is a number of days, from -2 to +2.

No step uses a fixed offset for a place. Offsets are always looked up for the moment in question.

Two days apart is real: when it is 12:30 AM on Wednesday in Kiritimati (UTC+14), it is 11:30 PM on Monday in Pago Pago (UTC-11).

## Where the data comes from

Browsers include a copy of the IANA database, but its age depends on the device. In 2026 that started to matter: British Columbia and Alberta stopped changing their clocks, and Cuba cancelled its November change a few days before it was due. Node 22.23.5, released with the 2026e data, still gives the wrong time in Havana for January 2027.

So the app ships its own copy. `scripts/build_zones.py` downloads a pinned release (currently 2026f), checks its SHA-256 and writes every clock change from 1900 to 2100 to `src/data/zones.json`. It is 300 KB, about 27 KB compressed. A shared link gives the same answer on every device.

`src/time/zoneTable.ts` looks up offsets in that table. Calendar arithmetic (leap years, month ends, weekdays) is done by [temporal-polyfill](https://www.npmjs.com/package/temporal-polyfill), an implementation of the new JavaScript date standard, which Safari may not have yet.

## Times that don't exist, and times that happen twice

| Case | Example in New York | What the app does |
|---|---|---|
| Skipped | 2:30 AM, 14 March 2027 | Says the time doesn't exist, uses 3:30 AM |
| Repeated | 1:30 AM, 7 November 2027 | Uses the first, offers the second |

To find these, the app tries every offset the zone used within two days of the typed time and keeps the ones that read back as that time. None means skipped, two means repeated. Samoa's missing 30 December 2011 is the same case, 24 hours long.

## How it is checked

- `reference.test.ts` compares the table with the separate time zone data inside Node, either side of every clock change and every 61 days in between, for every zone from 1900 to 2100. The only differences allowed are the ones in the 2026f release notes.
- `convert.test.ts` has worked examples for each kind of day, month, year and clock change. The main example was checked against timeanddate.com.
- CI rebuilds `zones.json` from the pinned release and fails if the committed file is different.

## Knowing when it is old

`scripts/check_release.py` compares the pinned release with the newest one on PyPI. CI fails when they differ, and so does publishing. Each time the page is published it is stamped with that day's date, shown at the bottom.

If that was more than 90 days ago, answers for dates after the check say that the clock rules may have changed. The age of the release itself isn't used, because long gaps are normal: 2025b and 2025c were almost nine months apart.

## Updating the data

1. Put the new `tzdata` wheel address and SHA-256 from [PyPI](https://pypi.org/project/tzdata/#files) in `scripts/build_zones.py`.
2. Run `npm run data` and read the diff. This also refreshes the city list.
3. Run `npm test`. If Node has a different release, `reference.test.ts` needs the differences from the IANA release notes.
