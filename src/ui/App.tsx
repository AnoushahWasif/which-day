import { useState } from 'react';
import { suggestions } from '../state/saved';
import { typedFor } from '../time/convert';
import { lastChecked } from '../time/dataAge';
import { dayMonthYear } from '../time/format';
import { IANA_RELEASE } from '../time/zoneTable';
import { Answer } from './Answer';
import { ClockNotice } from './ClockNotice';
import { DateField } from './DateField';
import { DayBoard } from './DayBoard';
import { PlacePicker } from './PlacePicker';
import { ReaderTime } from './ReaderTime';
import { Share } from './Share';
import { TimeField } from './TimeField';
import { Timeline } from './Timeline';
import { useConverter } from './useConverter';

export function App() {
  const { state, dispatch, resolution, source, results, reader, shareHash, live } = useConverter();
  const { from, typed, saved, notice } = state;
  const { hour12 } = saved;
  const [dateProblem, setDateProblem] = useState('');
  const [timeProblem, setTimeProblem] = useState('');
  // Remounts the date and time fields, to drop anything half-typed.
  const [fresh, setFresh] = useState(0);

  const shown = typed?.local ?? source.local;
  const blocked = dateProblem !== '' || timeProblem !== '';
  const suggested = suggestions(saved);
  const main = results[0];
  const checked = lastChecked();

  const resetFields = () => {
    setDateProblem('');
    setTimeProblem('');
    setFresh((n) => n + 1);
  };

  return (
    <>
      <header>
        <h1>Which Day <span>What day is it there?</span></h1>
        <div className="segmented" role="group" aria-label="Clock">
          <button type="button" aria-pressed={hour12} onClick={() => { dispatch({ type: 'clock', hour12: true }); resetFields(); }}>12-hour</button>
          <button type="button" aria-pressed={!hour12} onClick={() => { dispatch({ type: 'clock', hour12: false }); resetFields(); }}>24-hour</button>
        </div>
      </header>
      <main>
        {notice && <p className="notice" role="alert">{notice}</p>}
        {reader && !blocked && <ReaderTime reader={reader} from={from} source={source} hour12={hour12} />}
        <div className="converter">
          <section className="source" aria-label="Convert from">
            <PlacePicker label="From" value={from} suggestions={suggested} onPick={(place) => { dispatch({ type: 'from', place }); }} />
            <div key={fresh} className="when">
              <DateField
                value={shown}
                problem={dateProblem}
                onProblem={setDateProblem}
                onChange={(date) => { dispatch({ type: 'time', local: date.toPlainDateTime(shown.toPlainTime()) }); }}
              />
              <TimeField
                value={shown}
                hour12={hour12}
                problem={timeProblem}
                onProblem={setTimeProblem}
                onChange={(hour, minute) => { dispatch({ type: 'time', local: shown.with({ hour, minute }) }); }}
              />
            </div>
            <div className="source-actions">
              <button type="button" aria-pressed={live} onClick={() => { dispatch({ type: 'now' }); resetFields(); }}>
                {live ? 'Showing the time now' : 'Use the time now'}
              </button>
              <button type="button" onClick={() => { if (main) dispatch({ type: 'swap', destination: main.moment }); resetFields(); }}>
                <span aria-hidden="true">⇄</span> Swap places
              </button>
            </div>
            {!blocked && (
              <ClockNotice
                resolution={resolution}
                typed={shown}
                place={from.name}
                hour12={hour12}
                onPick={(pick) => { dispatch({ type: 'time', local: shown, pick }); }}
              />
            )}
          </section>
          {main && (
            <Answer
              result={main}
              from={from}
              source={source}
              hour12={hour12}
              live={live}
              blocked={blocked}
              suggestions={suggested}
              onPick={(place) => { dispatch({ type: 'main', place }); }}
            />
          )}
        </div>
        {!blocked && (
          <>
            <Share hash={shareHash} from={from} source={source} results={results} hour12={hour12} />
            <DayBoard
              results={results}
              from={from}
              source={source}
              hour12={hour12}
              favourites={saved.favourites}
              suggestions={suggested}
              onMain={(place) => { dispatch({ type: 'main', place }); }}
              onAdd={(place) => { dispatch({ type: 'add', place }); }}
              onRemove={(place) => { dispatch({ type: 'remove', place }); }}
              onFavourite={(place) => { dispatch({ type: 'favourite', place }); }}
            />
            <Timeline
              results={results}
              from={from}
              source={source}
              hour12={hour12}
              onMove={(moment) => { dispatch({ type: 'time', ...typedFor(moment) }); resetFields(); }}
            />
          </>
        )}
      </main>
      <footer>
        <p>
          Time zone data: IANA {IANA_RELEASE}{checked && `, checked ${dayMonthYear(checked)}`}. Cities: <a href="https://www.geonames.org/">GeoNames</a>, CC BY 4.0.{' '}
          <a href="https://github.com/AnoushahWasif/which-day">Source code</a>
        </p>
      </footer>
    </>
  );
}
