import { useId, useState } from 'react';
import { Temporal } from 'temporal-polyfill';
import { FIRST_YEAR, LAST_YEAR, type LocalTime } from '../time/convert';
import { fullDate } from '../time/format';
import { parseLocal } from '../state/link';

interface Props {
  value: LocalTime;
  onChange: (date: Temporal.PlainDate) => void;
  onProblem: (problem: string) => void;
  problem: string;
}

export function DateField({ value, onChange, onProblem, problem }: Props) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);

  const check = (text: string) => {
    const parsed = parseLocal(`${text}T00:00`);
    if (parsed) onChange(parsed.toPlainDate());
    return parsed !== null;
  };
  const step = (days: number) => {
    const next = value.add({ days });
    if (next.year < FIRST_YEAR || next.year > LAST_YEAR) return;
    setDraft(null);
    onProblem('');
    onChange(next.toPlainDate());
  };

  return (
    <div className="field">
      <label htmlFor={id}>Date</label>
      <div className="date-row">
        <button type="button" className="step" aria-label="Day before" onClick={() => { step(-1); }}>‹</button>
        <input
          id={id}
          type="date"
          min={`${String(FIRST_YEAR)}-01-01`}
          max={`${String(LAST_YEAR)}-12-31`}
          value={draft ?? value.toPlainDate().toString()}
          aria-invalid={problem !== ''}
          aria-describedby={`${id}-help`}
          onChange={(event) => {
            // Half-typed dates arrive as "" or as years like 0002, so problems wait for blur.
            setDraft(event.target.value);
            if (check(event.target.value)) onProblem('');
          }}
          onBlur={() => {
            if (draft === null) return;
            if (check(draft)) setDraft(null);
            else onProblem(`Enter a real date between ${String(FIRST_YEAR)} and ${String(LAST_YEAR)}.`);
          }}
        />
        <button type="button" className="step" aria-label="Day after" onClick={() => { step(1); }}>›</button>
      </div>
      <p id={`${id}-help`} className={problem ? 'problem' : 'field-help'}>{problem || fullDate(value)}</p>
    </div>
  );
}
