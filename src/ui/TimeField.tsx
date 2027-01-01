import { useId, useState } from 'react';
import type { LocalTime } from '../time/convert';

interface Props {
  value: LocalTime;
  hour12: boolean;
  onChange: (hour: number, minute: number) => void;
  onProblem: (problem: string) => void;
  problem: string;
}

const two = (n: number) => String(n).padStart(2, '0');
const whole = (text: string) => (/^\d{1,2}$/.test(text) ? Number(text) : NaN);

export function TimeField({ value, hour12, onChange, onProblem, problem }: Props) {
  const id = useId();
  const [draft, setDraft] = useState<{ hour: string; minute: string } | null>(null);
  const pm = value.hour >= 12;
  const shown = draft ?? {
    hour: hour12 ? String(value.hour % 12 || 12) : two(value.hour),
    minute: two(value.minute),
  };

  /** Returns what is wrong, or "" after passing a good time on. */
  const check = (next: { hour: string; minute: string }): string => {
    const hour = whole(next.hour);
    const minute = whole(next.minute);
    if (hour12 && !(hour >= 1 && hour <= 12)) {
      return hour >= 13 && hour <= 23 ? 'For hours after 12, switch to the 24-hour clock.' : 'The hour must be 1 to 12.';
    }
    if (!(hour >= 0 && hour <= 23)) return 'The hour must be 0 to 23.';
    if (!(minute >= 0 && minute <= 59)) return 'The minutes must be 0 to 59.';
    onChange(hour12 ? (hour % 12) + (pm ? 12 : 0) : hour, minute);
    return '';
  };
  const edit = (next: { hour: string; minute: string }) => {
    setDraft(next);
    // An empty box is someone about to type, not a mistake yet.
    if (next.hour === '' || next.minute === '') return;
    onProblem(check(next));
  };
  const finish = () => {
    if (!draft) return;
    const wrong = check(draft);
    onProblem(wrong);
    if (!wrong) setDraft(null);
  };
  const half = (toPm: boolean) => {
    setDraft(null);
    onProblem('');
    onChange((value.hour % 12) + (toPm ? 12 : 0), value.minute);
  };

  return (
    <fieldset className="field">
      <legend>Time</legend>
      <div className="time-row">
        <input
          aria-label="Hour"
          inputMode="numeric"
          maxLength={2}
          autoComplete="off"
          value={shown.hour}
          aria-invalid={problem !== ''}
          aria-describedby={`${id}-help`}
          onFocus={(event) => { event.target.select(); }}
          onChange={(event) => { edit({ ...shown, hour: event.target.value }); }}
          onBlur={finish}
        />
        <span aria-hidden="true">:</span>
        <input
          aria-label="Minute"
          inputMode="numeric"
          maxLength={2}
          autoComplete="off"
          value={shown.minute}
          aria-invalid={problem !== ''}
          aria-describedby={`${id}-help`}
          onFocus={(event) => { event.target.select(); }}
          onChange={(event) => { edit({ ...shown, minute: event.target.value }); }}
          onBlur={finish}
        />
        {hour12 && (
          <div className="segmented" role="group" aria-label="AM or PM">
            <button type="button" aria-pressed={!pm} onClick={() => { half(false); }}>AM</button>
            <button type="button" aria-pressed={pm} onClick={() => { half(true); }}>PM</button>
          </div>
        )}
      </div>
      <p id={`${id}-help`} className={problem ? 'problem' : 'field-help'}>{problem}</p>
    </fieldset>
  );
}
