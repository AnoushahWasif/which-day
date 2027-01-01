import type { LocalTime, Resolution } from '../time/convert';
import { clock, dayMonthYear, zoneLabel } from '../time/format';

interface Props {
  resolution: Resolution;
  typed: LocalTime;
  place: string;
  hour12: boolean;
  onPick: (pick: 'earlier' | 'later') => void;
}

/** Explains a typed time that the clocks skip or show twice. */
export function ClockNotice({ resolution, typed, place, hour12, onPick }: Props) {
  if (resolution.kind === 'once') return null;
  const time = clock(typed, hour12);

  if (resolution.kind === 'skipped') {
    const { clocksStoppedAt: stop, clocksResumedAt: resume, moment } = resolution;
    const sameDate = stop.toPlainDate().equals(resume.toPlainDate());
    const say = (t: LocalTime) => (sameDate ? clock(t, hour12) : `${dayMonthYear(t)}, ${clock(t, hour12)}`);
    return (
      <div className="notice" role="status">
        <p>
          <strong>{time} on {dayMonthYear(typed)} didn’t happen in {place}.</strong> Clocks go from {say(stop)} straight to {say(resume)}.
          Using {say(moment.local)} instead.
        </p>
      </div>
    );
  }

  const { earlier, later, moment } = resolution;
  return (
    <div className="notice">
      <p role="status"><strong>{time} happens twice in {place} on this day,</strong> because the clocks go back. Which one do you mean?</p>
      <div className="segmented" role="group" aria-label={`Which ${time}`}>
        <button type="button" aria-pressed={moment.epochSeconds === earlier.epochSeconds} onClick={() => { onPick('earlier'); }}>First ({zoneLabel(earlier.state)})</button>
        <button type="button" aria-pressed={moment.epochSeconds === later.epochSeconds} onClick={() => { onPick('later'); }}>Second ({zoneLabel(later.state)})</button>
      </div>
    </div>
  );
}
