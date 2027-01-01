import { placeContext, type Place } from '../places/places';
import { MAX_PLACES } from '../state/link';
import type { Suggestion } from '../state/saved';
import type { Moment } from '../time/convert';
import { clock, dayMonthYear, dayShiftLabel, difference, weekday } from '../time/format';
import { PlacePicker } from './PlacePicker';
import { shiftArrow, shiftOf } from './shift';
import type { Result } from './useConverter';

interface Props {
  results: Result[];
  from: Place;
  source: Moment;
  hour12: boolean;
  favourites: string[];
  suggestions: Suggestion[];
  onMain: (place: Place) => void;
  onAdd: (place: Place) => void;
  onRemove: (place: Place) => void;
  onFavourite: (place: Place) => void;
}

export function DayBoard({ results, from, source, hour12, favourites, suggestions, onMain, onAdd, onRemove, onFavourite }: Props) {
  const shifts = [...new Set([0, ...results.map((r) => r.dayShift)])].sort((a, b) => a - b);

  return (
    <section className="board" aria-labelledby="board-title">
      <div className="section-head">
        <h2 id="board-title">Your places, by day</h2>
        {results.length < MAX_PLACES ? (
          <PlacePicker label="Add a place" placeholder="City or country" suggestions={suggestions} onPick={onAdd} />
        ) : (
          <p className="field-help">{MAX_PLACES} places is the limit. Remove one to add another.</p>
        )}
      </div>
      <div className="days">
        {shifts.map((shift) => {
          const here = results
            .filter((r) => r.dayShift === shift)
            .sort((a, b) => a.moment.state.offset - b.moment.state.offset);
          const date = here[0]?.moment.local ?? source.local;
          return (
            <section key={shift} className={`day ${shiftOf(shift)}`} aria-labelledby={`day-${String(shift)}`}>
              <h3 id={`day-${String(shift)}`}>
                <span className="day-shift"><span aria-hidden="true">{shiftArrow(shift)}</span> {dayShiftLabel(shift)}</span>
                <span className="day-date">{weekday(date)}</span>
                <span className="day-month">{dayMonthYear(date)}</span>
              </h3>
              <ul>
                {shift === 0 && (
                  <li className="row source-row">
                    <span className="row-time">{clock(source.local, hour12)}</span>
                    <span className="row-place"><strong>{from.name}</strong><small>Converting from here</small></span>
                  </li>
                )}
                {here.map(({ place, moment, ahead }) => {
                  const starred = favourites.includes(place.id);
                  return (
                    <li key={place.id} className="row">
                      <span className="row-time">{clock(moment.local, hour12)}</span>
                      <span className="row-place">
                        <button type="button" className="link" title="Show as the main result" onClick={() => { onMain(place); }}>{place.name}</button>
                        <small>{placeContext(place)}</small>
                        <small>{difference(ahead, from.name)}</small>
                      </span>
                      <span className="row-actions">
                        <button type="button" aria-pressed={starred} aria-label={`Favourite ${place.name}`} onClick={() => { onFavourite(place); }}>
                          {starred ? '★' : '☆'}
                        </button>
                        {results.length > 1 && (
                          <button type="button" aria-label={`Remove ${place.name}`} onClick={() => { onRemove(place); }}>×</button>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </section>
  );
}
