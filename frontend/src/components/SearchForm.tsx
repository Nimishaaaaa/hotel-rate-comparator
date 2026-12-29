import { FormEvent, useState } from 'react';
import type { SearchParams } from '../api';
import { addDays, today } from '../format';
import { DEMO_CITIES } from '../cities';

interface Props {
  loading: boolean;
  onSearch: (params: SearchParams) => void;
  onCancel: () => void;
}

export default function SearchForm({ loading, onSearch, onCancel }: Props) {
  const [city, setCity] = useState('');
  const [checkIn, setCheckIn] = useState(addDays(today(), 1));
  const [checkOut, setCheckOut] = useState(addDays(today(), 3));

  function handleCheckInChange(value: string) {
    setCheckIn(value);
    // Keep the stay at least one night long.
    if (value && checkOut <= value) setCheckOut(addDays(value, 1));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSearch({ city: city.trim(), checkIn, checkOut });
  }

  return (
    <form className="search-bar" onSubmit={handleSubmit}>
      <label className="field field-city">
        <span className="field-label">Destination</span>
        <input
          type="text"
          placeholder="Which city? e.g. Delhi"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          list="city-suggestions"
          autoComplete="off"
          required
          disabled={loading}
        />
        {/* Browser-native type-ahead: typing "De" suggests Delhi. */}
        <datalist id="city-suggestions">
          {DEMO_CITIES.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </label>

      <label className="field">
        <span className="field-label">Check-in</span>
        <input
          type="date"
          value={checkIn}
          min={today()}
          onChange={(e) => handleCheckInChange(e.target.value)}
          required
          disabled={loading}
        />
      </label>

      <label className="field">
        <span className="field-label">Check-out</span>
        <input
          type="date"
          value={checkOut}
          min={checkIn ? addDays(checkIn, 1) : today()}
          onChange={(e) => setCheckOut(e.target.value)}
          required
          disabled={loading}
        />
      </label>

      {loading ? (
        <button type="button" className="button button-secondary" onClick={onCancel}>
          Cancel
        </button>
      ) : (
        <button type="submit" className="button button-primary">
          Search
        </button>
      )}
    </form>
  );
}
