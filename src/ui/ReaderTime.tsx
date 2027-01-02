import type { Place } from '../places/places';
import type { Moment } from '../time/convert';
import { calendarNote, clock, fullDate } from '../time/format';
import { shiftArrow, shiftOf, shiftSentence } from './shift';
import type { ReaderTime as Reader } from './useConverter';

interface Props {
  reader: Reader;
  from: Place;
  source: Moment;
  hour12: boolean;
}

export function ReaderTime({ reader, from, source, hour12 }: Props) {
  const { city, moment, dayShift } = reader;
  const note = calendarNote(source.local, moment.local);
  return (
    <section className={`reader ${shiftOf(dayShift)}`} aria-labelledby="reader-title">
      <h2 id="reader-title">Your time{city && ` (${city})`}</h2>
      <p className="reader-time">{fullDate(moment.local)}, {clock(moment.local, hour12)}</p>
      <p>
        <span aria-hidden="true">{shiftArrow(dayShift)}</span> {shiftSentence(dayShift, from.name)}
        {note && `, ${note}`}
      </p>
    </section>
  );
}
