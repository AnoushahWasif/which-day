import type { Place } from '../places/places';
import type { Suggestion } from '../state/saved';
import { nextDifferenceChange, type Moment } from '../time/convert';
import { lastChecked, mayBeOutdated } from '../time/dataAge';
import { calendarNote, clock, dayMonthYear, difference, duration, weekday, zoneLabel } from '../time/format';
import { PlacePicker } from './PlacePicker';
import { shiftArrow, shiftOf, shiftSentence } from './shift';
import type { Result } from './useConverter';

interface Props {
  result: Result;
  from: Place;
  source: Moment;
  hour12: boolean;
  live: boolean;
  blocked: boolean;
  suggestions: Suggestion[];
  onPick: (place: Place) => void;
}

function certainty(source: Moment): string {
  const thisYear = new Date().getUTCFullYear();
  if (source.local.year < 1970) return 'Clock records from before 1970 are incomplete for some places.';
  if (source.local.year > thisYear + 1) return 'Uses today’s clock rules. Governments may change them before then.';
  return '';
}

export function Answer({ result, from, source, hour12, live, blocked, suggestions, onPick }: Props) {
  const { place, moment, dayShift, ahead } = result;
  const note = calendarNote(source.local, moment.local);
  const change = nextDifferenceChange(source, moment);
  const doubt = certainty(source);
  const checked = lastChecked();

  return (
    <section className={`answer ${blocked ? 'blocked' : shiftOf(dayShift)}`} aria-label="Result">
      <PlacePicker label="To" value={place} suggestions={suggestions} onPick={onPick} />
      {blocked ? (
        <p className="answer-wait">Fix the date or time to see the result.</p>
      ) : (
        <>
          <div aria-live={live ? 'off' : 'polite'} aria-atomic="true">
            <p className="answer-date">
              <span className="answer-weekday">{weekday(moment.local)},</span> <span>{dayMonthYear(moment.local)}</span>
            </p>
            <p className="answer-time">{clock(moment.local, hour12)}</p>
            <p className="answer-shift">
              <span aria-hidden="true">{shiftArrow(dayShift)}</span> {shiftSentence(dayShift, from.name)}
              {note && `, ${note}`}
            </p>
          </div>
          <p className="answer-detail">{difference(ahead, from.name)} ({zoneLabel(moment.state)})</p>
          {change && (
            <p className="answer-detail">
              From {dayMonthYear(change.at.local)}:{' '}
              {change.ahead === 0 ? 'the same time' : `${duration(change.ahead)} ${change.ahead > 0 ? 'ahead' : 'behind'}`}
            </p>
          )}
          {doubt && <p className="answer-detail">{doubt}</p>}
          {checked && mayBeOutdated(source.local, checked) && (
            <p className="answer-detail">
              Clock rules last checked on {dayMonthYear(checked)}. If either place has changed its clocks since, this could be wrong.
            </p>
          )}
        </>
      )}
    </section>
  );
}
