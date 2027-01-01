import type { Place } from '../places/places';
import { compare, dayBounds, daySpans, momentAt, type Moment } from '../time/convert';
import { clock, fullDate, monthName, weekday } from '../time/format';
import { shiftOf } from './shift';
import type { Result } from './useConverter';

interface Props {
  results: Result[];
  from: Place;
  source: Moment;
  hour12: boolean;
  onMove: (moment: Moment) => void;
}

const STEP = 15 * 60;
const TICK = 6 * 3600;

export function Timeline({ results, from, source, hour12, onMove }: Props) {
  const { start, end } = dayBounds(source);
  const percent = (at: number) => `${String(((at - start) / (end - start)) * 100)}%`;
  // A 25-hour day would put a fifth label past the right edge, so there are always four.
  const ticks = [0, 1, 2, 3].map((i) => start + i * TICK);
  const rows = [{ place: from, moment: source }, ...results];

  return (
    <section className="timeline" aria-labelledby="timeline-title">
      <h2 id="timeline-title">When the day changes</h2>
      <p className="section-note">
        All of {weekday(source.local)} in {from.name}. Drag the slider to see who is on a different day.
      </p>
      <div className="track-row">
        <label htmlFor="scrub" className="track-name">Time in {from.name}</label>
        <div className="scrub">
          <input
            id="scrub"
            type="range"
            min={start}
            max={end}
            step={STEP}
            value={source.epochSeconds}
            aria-valuetext={`${clock(source.local, hour12)}, ${fullDate(source.local)}`}
            // The right edge is midnight, which belongs to the next day, so it stops a minute short.
            onChange={(event) => { onMove(momentAt(source.zone, Math.min(Number(event.target.value), end - 60))); }}
          />
          <div className="ticks" aria-hidden="true">
            {ticks.map((at) => (
              <span key={at} style={{ left: percent(at) }}>{clock(momentAt(source.zone, at).local, hour12)}</span>
            ))}
          </div>
        </div>
      </div>
      <ul>
        {rows.map(({ place, moment }, index) => {
          const spans = daySpans(place.zone, start, end);
          const inWords = spans
            .map((s, i) => `${i === 0 ? '' : `from ${clock(momentAt(source.zone, s.start).local, hour12)} `}${weekday(s.local)}`)
            .join(', ');
          return (
            <li key={`${place.id}-${String(index)}`} className="track-row">
              <span className="track-name">{place.name} <small>{clock(moment.local, hour12)}</small></span>
              <div className="track">
                <span className="visually-hidden">{inWords}</span>
                <div aria-hidden="true">
                  {spans.map((s) => {
                    const { dayShift } = compare(momentAt(source.zone, s.start), momentAt(place.zone, s.start));
                    return (
                      <span key={s.start} className={`span ${shiftOf(dayShift)}`} style={{ left: percent(s.start), width: percent(start + s.end - s.start) }}>
                        <span>{weekday(s.local).slice(0, 3)} {s.local.day} {monthName(s.local).slice(0, 3)}</span>
                      </span>
                    );
                  })}
                  <span className="marker" style={{ left: percent(source.epochSeconds) }} />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
