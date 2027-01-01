# Existing time converters

Looked at on 2 January 2027, signed out, on a desktop. The question for each one: if it is 4:00 PM on 18 January in Pakistan, how quickly can I tell which *day* it is somewhere else?

| | timeanddate converter | World Time Buddy | Savvy Time |
|---|---|---|---|
| Any date | Yes | Yes, calendar and day tabs | Yes |
| Several places | Up to 12 | Yes | Yes |
| Destination date | `Mon, 18 Jan 2027` in small text | `Fri, Jan 1`, small, no year | `Fri, Jan 1`, small, no year |
| How a different day is marked | Nothing, you compare the dates | Date turns blue | Date turns orange, plus "(previous day)" for screen readers |
| Difference | "10 hour(s) behind" | `-15` | "10h behind" |
| Time that happens twice | Shows one reading, doesn't say so | Not checked | Not checked |
| Link to a result | Yes | Yes | Yes |
| Saves places | No, needs an account and a separate page | With a free account | Not seen |
| Ads | Yes | None seen | Yes |

## What they do well

- **timeanddate** has the best data. It already had Cuba's cancelled clock change from late October 2026, and its full dates include the year. It also lists public holidays.
- **World Time Buddy** has the best picture of a day. Its hour strips make it easy to find a time that suits everyone.
- **Savvy Time** is the cleanest of the three, and does say "previous day", though only in text a sighted user doesn't see.

## What is missing

1. **The day is a detail.** The time is large and the date is small grey text in the corner. With eight cities on screen you read eight dates and compare them yourself.
2. **The list isn't organised by day.** Cities on Sunday and cities on Monday are mixed together.
3. **Clock changes are silent.** For 1:30 AM on 1 November 2026 in New York, which happened twice, timeanddate showed the first reading with no note that there was a second.
4. **Nothing says when the difference will change.** A weekly call between Pakistan and New York moves by an hour in March.

## What Which Day does about it

1. The destination date is the largest thing in the result, with "Previous day", "Same day" or "Next day" in words next to it.
2. Other places are grouped under the date they are on, so a city on a different day is in a different column.
3. Skipped and repeated times are explained, and a repeated time lets you choose which one you meant.
4. Each result says when the difference next changes.
5. No account or ads. Favourites stay in the browser.

It doesn't try to replace the meeting planners: no working hours, holidays or calendar export.

## Not covered

- time.is blocked the automated browser with a bot check, and everytimezone.com and dateful.com didn't load. They are left out instead of described from memory.
- The mobile apps were not tried.

## Sources

- [timeanddate converter](https://www.timeanddate.com/worldclock/converter.html) and [its help page](https://www.timeanddate.com/worldclock/converter-help.html) (12-place limit, no saved places)
- [World Time Buddy](https://www.worldtimebuddy.com/)
- [Savvy Time converter](https://savvytime.com/converter)
- [IANA time zone database](https://www.iana.org/time-zones)
