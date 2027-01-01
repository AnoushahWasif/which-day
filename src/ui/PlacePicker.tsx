import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { placeContext, searchPlaces, type Place } from '../places/places';
import type { Suggestion } from '../state/saved';

interface Props {
  label: string;
  /** Leave out for a field that adds a place and then clears. */
  value?: Place;
  placeholder?: string;
  suggestions: Suggestion[];
  onPick: (place: Place) => void;
}

export function PlacePicker({ label, value, placeholder, suggestions, onPick }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  // Null when nothing is being typed, so the field shows the chosen place.
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const searching = query !== null && query.trim() !== '';
  const search = searching ? searchPlaces(query) : null;
  const options = search
    ? search.places.map((place) => ({ place, hint: placeContext(place) }))
    : suggestions.map(({ place, reason }) => ({ place, hint: `${placeContext(place)} (${reason.toLowerCase()})` }));
  const showList = open && options.length > 0;
  const message = search?.note || (open && searching && options.length === 0 ? `No city found for "${query.trim()}". Try the nearest large city.` : '');

  const close = () => {
    setOpen(false);
    setQuery(null);
    setActive(0);
  };
  const choose = (place: Place | undefined) => {
    if (!place) return;
    onPick(place);
    close();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!showList) { setOpen(true); return; }
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((active + step + options.length) % options.length);
    } else if (event.key === 'Enter' && showList) {
      event.preventDefault();
      choose(options[active]?.place);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      close();
    }
  };

  return (
    <div className="picker">
      <label htmlFor={id}>{label}</label>
      <input
        ref={input}
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        aria-expanded={showList}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={showList ? `${id}-${String(active)}` : undefined}
        aria-describedby={`${id}-note`}
        placeholder={placeholder}
        value={query ?? value?.name ?? ''}
        onFocus={() => { setOpen(true); input.current?.select(); }}
        onClick={() => { setOpen(true); }}
        onBlur={close}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(0); }}
        onKeyDown={onKeyDown}
      />
      {value && <p className="picker-context">{placeContext(value)}</p>}
      <div className="picker-popup" hidden={!showList && message === ''}>
        <p id={`${id}-note`} className="picker-note" role="status">{message}</p>
        <ul id={`${id}-list`} role="listbox" aria-label={`Places for: ${label}`} hidden={!showList}>
          {options.map(({ place, hint }, index) => (
            // The keyboard is handled on the input, which keeps focus while the list is open.
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events
            <li
              key={place.id}
              id={`${id}-${String(index)}`}
              role="option"
              tabIndex={-1}
              aria-selected={index === active}
              // Keeps focus in the input; otherwise blur closes the list before the click lands.
              onMouseDown={(event) => { event.preventDefault(); }}
              onMouseEnter={() => { setActive(index); }}
              onClick={() => { choose(place); }}
            >
              <span>{place.name}</span> <small>{hint}</small>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
