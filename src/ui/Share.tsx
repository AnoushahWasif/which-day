import { useState } from 'react';
import type { Place } from '../places/places';
import type { Moment } from '../time/convert';
import { clock, dayShiftLabel, fullDate } from '../time/format';
import type { Result } from './useConverter';

interface Props {
  hash: string;
  from: Place;
  source: Moment;
  results: Result[];
  hour12: boolean;
}

export function asText({ from, source, results, hour12 }: Omit<Props, 'hash'>): string {
  const line = (moment: Moment) => `${fullDate(moment.local)}, ${clock(moment.local, hour12)}`;
  return [
    `${line(source)} in ${from.name} is:`,
    ...results.map((r) => `${line(r.moment)} in ${r.place.name} (${dayShiftLabel(r.dayShift).toLowerCase()})`),
  ].join('\n');
}

export function Share(props: Props) {
  const [message, setMessage] = useState('');
  const [manual, setManual] = useState('');

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setManual('');
      setMessage(done);
    } catch {
      setManual(text);
      setMessage('This browser blocked copying. Select the text below and copy it.');
    }
  };

  return (
    <section className="share" aria-label="Share">
      <button
        type="button"
        onClick={() => {
          const url = new URL(window.location.href);
          url.hash = props.hash;
          void copy(url.href, 'Link copied. It opens with this exact date, time and places.');
        }}
      >
        Copy link
      </button>
      <button type="button" onClick={() => { void copy(asText(props), 'Copied as text.'); }}>Copy as text</button>
      <p role="status">{message}</p>
      {manual && <textarea readOnly aria-label="Text to copy" rows={4} value={manual} />}
    </section>
  );
}
