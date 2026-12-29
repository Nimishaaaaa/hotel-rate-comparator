import { useEffect, useRef, useState } from 'react';
import { searchHotels, SearchParams, SearchResponse, SupplierId } from './api';
import { formatDate } from './format';
import SearchForm from './components/SearchForm';
import ResultCard from './components/ResultCard';
import TravelBackground from './components/TravelBackground';
import SnowEffect from './components/SnowEffect';
import { BunnyLogo, MoonIcon, SnowflakeIcon, SunIcon } from './components/Icons';

type Theme = 'day' | 'night';

type View =
  | { kind: 'idle' }
  | { kind: 'loading'; city: string }
  | { kind: 'result'; params: SearchParams; data: SearchResponse }
  | { kind: 'error'; message: string }
  | { kind: 'cancelled' };

function UnavailableNote({ suppliers }: { suppliers: SupplierId[] }) {
  if (suppliers.length === 0) return null;
  const names = suppliers.map((s) => `Supplier ${s}`).join(' and ');
  return (
    <p className="note" role="status">
      {names} could not be reached, so results are based on the other supplier only.
    </p>
  );
}

export default function App() {
  const [view, setView] = useState<View>({ kind: 'idle' });
  const controllerRef = useRef<AbortController | null>(null);
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('theme') === 'night' ? 'night' : 'day'));
  const [snowing, setSnowing] = useState(false);

  // The theme is a data attribute on <html>; styles.css swaps the colour variables for it.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  async function handleSearch(params: SearchParams) {
    const controller = new AbortController();
    controllerRef.current = controller;
    setView({ kind: 'loading', city: params.city });

    try {
      const data = await searchHotels(params, controller.signal);
      setView({ kind: 'result', params, data });
    } catch (err) {
      if (controller.signal.aborted) {
        setView({ kind: 'cancelled' });
      } else {
        setView({ kind: 'error', message: err instanceof Error ? err.message : 'Something went wrong.' });
      }
    } finally {
      controllerRef.current = null;
    }
  }

  // Aborting the request closes the connection; the backend notices and cancels the workflow.
  function handleCancel() {
    controllerRef.current?.abort();
  }

  return (
    <div className="page">
      <TravelBackground />
      {snowing && <SnowEffect />}

      <header className="top-bar">
        <span className="logo">
          <BunnyLogo />
          StayFinder
        </span>
        <div className="top-actions">
          <button
            type="button"
            className="icon-button"
            onClick={() => setTheme(theme === 'day' ? 'night' : 'day')}
            aria-label={theme === 'day' ? 'Switch to night mode' : 'Switch to day mode'}
            title={theme === 'day' ? 'Night mode' : 'Day mode'}
          >
            {theme === 'day' ? <MoonIcon /> : <SunIcon />}
          </button>
          <button
            type="button"
            className={snowing ? 'icon-button icon-button-active' : 'icon-button'}
            onClick={() => setSnowing(!snowing)}
            aria-label={snowing ? 'Stop snow' : 'Let it snow'}
            aria-pressed={snowing}
            title={snowing ? 'Stop snow' : 'Let it snow'}
          >
            <SnowflakeIcon />
          </button>
        </div>
      </header>

      <main className="content">
        <section className="hero">
          <h1>Find the best hotel price</h1>
          <p className="muted">We compare two suppliers and show you the cheapest deal.</p>
          <SearchForm loading={view.kind === 'loading'} onSearch={handleSearch} onCancel={handleCancel} />
        </section>

        <section className="results" aria-live="polite">
          {view.kind === 'loading' && (
            <div className="loading" role="status">
              <span className="spinner" aria-hidden="true" />
              Comparing prices in {view.city} from Supplier A and Supplier B…
            </div>
          )}

          {view.kind === 'error' && (
            <div className="message message-error" role="alert">
              <strong>Search failed.</strong> {view.message}
            </div>
          )}

          {view.kind === 'cancelled' && <div className="message">Search cancelled.</div>}

          {view.kind === 'result' && view.data.status === 'no_hotels' && (
            <>
              <div className="message">
                <strong>No hotels found</strong> in {view.params.city} for these dates. Try another city.
              </div>
              <UnavailableNote suppliers={view.data.unavailableSuppliers} />
            </>
          )}

          {view.kind === 'result' && view.data.status === 'found' && (
            <>
              <ResultCard
                bestDeal={view.data.bestDeal}
                otherSupplierCheapest={view.data.otherSupplierCheapest}
                nights={view.data.nights}
                checkInLabel={formatDate(view.params.checkIn)}
                checkOutLabel={formatDate(view.params.checkOut)}
              />
              <UnavailableNote suppliers={view.data.unavailableSuppliers} />
            </>
          )}
        </section>
      </main>
    </div>
  );
}
