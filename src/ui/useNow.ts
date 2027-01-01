import { useEffect, useState } from 'react';

const thisMinute = () => Math.floor(Date.now() / 60_000) * 60;

/** The current minute in epoch seconds, updated as the minute changes while `active`. */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(thisMinute);
  useEffect(() => {
    if (!active) return;
    let timer = 0;
    const tick = () => {
      setNow(thisMinute());
      window.clearTimeout(timer);
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 20);
    };
    tick();
    // Timers stop while a phone sleeps, so catch up when the page is looked at again.
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [active]);
  return now;
}
