# Hotel Rate Comparator

Search hotels in a city for given dates. The backend asks **two hotel suppliers in parallel**, handles their delays, errors and timeouts with **Temporal** workflows, and returns the **cheapest** hotel.

| Part | Tech | Folder | Port |
|---|---|---|---|
| Frontend | React 19 + TypeScript (Vite), plain CSS | `frontend/` | 5173 |
| Backend API | Node.js + TypeScript + Express 5 + Temporal client | `backend/src/api/` | 3001 |
| Temporal Worker | Temporal TypeScript SDK (workflow + activity) | `backend/src/temporal/` | — |
| Mock suppliers | Express 5 (`/supplierA/hotels`, `/supplierB/hotels`) | `mock-suppliers/` | 4000 |
| Temporal Server | Temporal CLI dev server | — | 7233 (UI 8233) |
| Tests | Jest + ts-jest + `@temporalio/testing` | `backend/test/` | — |

```
Browser ──GET /api/search-hotels──▶ API ──start workflow──▶ Temporal Server ◀──▶ Worker
   ▲  (Cancel = abort request)        │                                          │  fetchHotels('A'), fetchHotels('B')
   └──────── JSON result ─────────────┘                                          ▼  in parallel
                                                                        Mock suppliers A and B
```

**Page extras (UI only):**
- a drawn travel background (inline SVG, no image files);
- a day/night theme button, remembered after a refresh;
- a snow button that turns falling snow on and off;
- a small bunny logo.

---

## Setup

**Prerequisites**
- **Node.js 22** or newer (built-in `fetch` is used).
- **Temporal CLI**, needed to run the app (the tests download their own server). Install one of these ways:
  - macOS: `brew install temporal`
  - Windows: `scoop install temporal-cli` or `winget install Temporal.TemporalCLI`
  - Any OS: download `https://temporal.download/cli/archive/latest?platform=<windows|darwin|linux>&arch=<amd64|arm64>`, unzip it, and put `temporal` on your PATH.

  Check with `temporal --version`.

**Install** (from the project root):
```
npm run install:all
```
This runs `npm install` in `mock-suppliers/`, `backend/` and `frontend/`.

---

## Running the app

Start each part in its own terminal, from the project root, in this order:

| # | Command | What it starts |
|---|---|---|
| 1 | `npm run temporal` | Temporal dev server on `localhost:7233`, web UI on http://localhost:8233 |
| 2 | `npm run mock` | Mock suppliers on http://localhost:4000 |
| 3 | `npm run worker` | **Temporal Worker**: runs the workflow and activities (wait for `Worker polling task queue "hotel-search"`) |
| 4 | `npm run backend` | **Backend** API on http://localhost:3001 |
| 5 | `npm run frontend` | **Frontend** on http://localhost:5173 |

Open **http://localhost:5173**, type a city (try `Paris`) and click **Search**.

The same scripts exist inside each package:
- `mock-suppliers`: `npm start`
- `backend`: `npm start` (API), `npm run worker`, `npm test`, `npm run typecheck`
- `frontend`: `npm run dev`, `npm run build`, `npm run typecheck`

Environment variables (all optional):

| Variable | Default | Used by |
|---|---|---|
| `TEMPORAL_ADDRESS` | `localhost:7233` | API, worker |
| `TEMPORAL_NAMESPACE` | `default` | API, worker |
| `SUPPLIER_BASE_URL` | `http://localhost:4000` | worker |
| `PORT` | `3001` (API), `4000` (mock) | API, mock suppliers |

---

## API

### `GET /api/search-hotels?city=Paris&checkIn=2027-01-10&checkOut=2027-01-12`

| Case | Status | Body |
|---|---|---|
| Found | 200 | `{"status":"found","bestDeal":{"hotelId":"PAR-1","name":"Seine View Hotel","price":8400,"supplier":"A"},"otherSupplierCheapest":{"hotelId":"PAR-1","name":"Seine View Hotel","price":9600,"supplier":"B"},"unavailableSuppliers":[],"nights":2}` |
| No hotels | 200 | `{"status":"no_hotels","message":"No hotels found","unavailableSuppliers":[],"nights":2}` |
| Invalid input | 400 | `{"error":"Check-out date must be after check-in date."}` |
| Both suppliers failed | 502 | `{"error":"Both suppliers are unavailable right now. Please try again."}` |
| Whole search took longer than 15s (e.g. no worker running) | 504 | `{"error":"The search took too long. Please try again."}` |
| Unexpected error | 500 | `{"error":"Something went wrong while searching. Please try again."}` |
| Client disconnected | — | Nothing is sent; the workflow is cancelled. |

- `unavailableSuppliers` lists any supplier that failed or timed out.
- `price` is the total for the stay, in INR.

### Mock suppliers
- `GET /supplierA/hotels` and `GET /supplierB/hotels`, with query `city`, `checkIn`, `checkOut`.
  - Response: `{ "hotels": [{ "hotelId", "name", "price" }] }`
- `GET /admin/behavior`: shows each supplier's current mode.
- `POST /admin/behavior`: body `{ "supplier": "A" | "B", "mode": "...", "delayMs"?: number, "failTimes"?: number }`.
- `POST /admin/reset`: both suppliers back to `normal`.

| Mode | Behaviour |
|---|---|
| `normal` | Returns the city's hotels immediately |
| `delay` | Answers after `delayMs` (default 2000ms), which is inside the 5s budget |
| `timeout` | Answers after `delayMs` (default 8000ms), which is past the 5s budget |
| `empty` | Returns `{ "hotels": [] }` |
| `error` | Always HTTP 500 |
| `flaky` | HTTP 500 for the first `failTimes` requests (default 2), then normal |

---

## How it works

`searchHotelsWorkflow` (`backend/src/temporal/workflows.ts`):
1. Runs the `fetchHotels('A')` and `fetchHotels('B')` activities **in parallel**.
2. A supplier that errors or times out is marked **unavailable**, and the workflow continues with the other one.
3. If the workflow is **cancelled**, the cancellation is passed on and the workflow ends as *Cancelled*.
4. `pickCheapest` (`backend/src/temporal/pickCheapest.ts`, a pure function) selects the cheapest hotel. **A tie goes to Supplier A.** If both suppliers are unavailable, it throws a non-retryable `ApplicationFailure` (`AllSuppliersFailed`).

Activity options:

| Option | Value | Why |
|---|---|---|
| `scheduleToCloseTimeout` | 5s | Total budget per supplier, **including retries**. After that the slow activity is dropped and the workflow proceeds. |
| `heartbeatTimeout` | 2s | Detects a dead worker. Heartbeats are also how cancellation reaches a running activity. |
| `retry` | 3 attempts, 300ms initial, ×2 backoff, 1s max | Two failures plus a success fit easily within 5s. |
| `cancellationType` | `WAIT_CANCELLATION_COMPLETED` | On cancel, the workflow waits until the activities confirm they stopped. |

The API also starts each workflow with **`workflowExecutionTimeout: 15s`** (`backend/src/api/app.ts`). It's a safety net for the whole search, for example when no worker is running: the workflow ends as *Timed out* and the API returns **504**. A normal search finishes within about 5s.

`fetchHotels` (`backend/src/temporal/activities.ts`):
- Heartbeats every second.
- Passes the activity's `cancellationSignal` to `fetch`, so a timeout or cancel **really aborts the HTTP call** to the supplier.
- Non-2xx responses throw, so Temporal retries them. A malformed body is non-retryable.

**Cancellation flow:**
1. The **Cancel** button calls `AbortController.abort()`.
2. The API sees the connection close (`res.on('close')`) and calls `handle.cancel()`.
3. Temporal cancels the activities, which abort their supplier requests.
4. The workflow ends as *Cancelled*, and the page shows "Search cancelled."

---

## Tests

```
npm test
```
- Runs 34 tests in about 30s. No other service needs to be running.
- The first run downloads a Temporal test server, so it needs internet once.

| File | Type | What it covers |
|---|---|---|
| `backend/test/pickCheapest.test.ts` | Unit | Scenarios 1–7 + edge rules (one fails + other empty, tie within one list) |
| `backend/test/activities.test.ts` | Unit | `fetchHotels` against a local HTTP server: success, 500 → retryable, empty, malformed → non-retryable, cancel aborts HTTP, heartbeats |
| `backend/test/workflow.test.ts` | Workflow (`@temporalio/testing`, real local server, fake activities) | All 10 scenarios |
| `backend/test/api.test.ts` | API (fake Temporal client) | 200 / 400 / 502 / 504 / 500 mapping, and disconnect → workflow cancel |

What each PDF scenario's tests check:

| # | Scenario | Expected outcome | Tests |
|---|---|---|---|
| 1 | Supplier A cheaper | Return A's result | unit + workflow "Scenario 1" |
| 2 | Supplier B cheaper | Return B's result | unit + workflow "Scenario 2" |
| 3 | Both return same rate | Pick Supplier A | unit + workflow "Scenario 3" |
| 4 | A fails, B succeeds | Return B's result | unit + workflow "Scenario 4" (also checks A was tried 3 times) |
| 5 | Both fail | Return error | unit + workflow "Scenario 5" + API "Scenario 5 over HTTP" (502) |
| 6 | One returns empty | Use available result | unit + workflow "Scenario 6" |
| 7 | Both return empty | "No hotels found" | unit + workflow "Scenario 7" + API "Scenario 7 over HTTP" |
| 8 | One supplier takes >5s | Cancel slow activity, proceed | workflow "Scenario 8" (B's result after 5–8s; slow activity really stopped by the timeout) |
| 9 | A fails 2x before success | Succeeds within retry policy | workflow "Scenario 9" (3 attempts) |
| 10 | User cancels mid-way | Workflow stops gracefully | workflow "Scenario 10" (status CANCELLED, activities stopped) + API "Scenario 10 over HTTP" |

---

## Triggering each scenario by hand

With all five parts running, search in the browser (or `curl "http://localhost:3001/api/search-hotels?city=Paris&checkIn=2027-01-10&checkOut=2027-01-12"`).

The mock data has **25 cities**. The city box suggests them as you type (e.g. "De" → Delhi). The city decides which comparison you see:

| Result | Cities |
|---|---|
| A is cheaper | Paris, Delhi, Pune, Manali, Rishikesh, Mandi, Ooty, Chennai, Nainital |
| B is cheaper | London, Gurgaon, Shimla, Mussoorie, Haridwar, Lucknow, Mumbai, Amritsar, Katra |
| Same cheapest price (A wins) | Rome, Bengaluru, Goa, Varanasi, Jammu |
| Only one supplier has hotels | Shoja (only A), Kashmir (only B) |
| No hotels at either | any other city, e.g. Tokyo |

- Names aren't case-sensitive.
- Common alternative spellings also work: New Delhi, Gurugram, Bangalore/Banglore, Bombay, Madras, Varnasi/Benares/Banaras, Mussorie, Nanital, Srinagar.
- The hotel data is in `mock-suppliers/src/catalog.ts`.

Supplier modes are switched with the mock's admin endpoint:
```
curl -X POST http://localhost:4000/admin/behavior -H "Content-Type: application/json" -d '{"supplier":"A","mode":"error"}'
curl -X POST http://localhost:4000/admin/reset
```

| # | Scenario | Setup | City | You should see |
|---|---|---|---|---|
| 1 | A cheaper | reset | Paris (or Delhi) | Seine View Hotel ₹8,400, Supplier A; B's ₹9,600 for comparison |
| 2 | B cheaper | reset | London (or Mumbai) | Soho Square Hotel ₹11,000, Supplier B |
| 3 | Same rate | reset | Rome (or Goa) | ₹7,800 from Supplier A ("same price, Supplier A shown first") |
| 4 | A fails, B succeeds | A → `error` | Paris | ₹9,600 from Supplier B + "Supplier A could not be reached" |
| 5 | Both fail | A → `error`, B → `error` | Paris | "Search failed. Both suppliers are unavailable right now…" |
| 6 | One returns empty | B → `empty` (or reset + city Shoja) | Paris | ₹8,400 from Supplier A |
| 7 | Both return empty | reset | Tokyo | "No hotels found" |
| 8 | One takes >5s | A → `timeout` | Paris | ~5s spinner, then B's result + "Supplier A could not be reached" |
| 9 | A fails 2x then succeeds | A → `{"mode":"flaky","failTimes":2}` | Paris | ~2s, then A's result |
| 10 | User cancels | A → `timeout` | Paris | Click **Cancel**: "Search cancelled." The API logs `client disconnected -> cancelling workflow` |

Useful places to watch:
- **Mock supplier log:** `caller disconnected after …ms` proves a slow request was really aborted (scenarios 8 and 10).
- **Temporal UI** (http://localhost:8233): each search's history, with retries, timeouts, cancel requests and the final status.

---

## Assumptions

1. The result is the **single cheapest hotel** across both suppliers. On a tie, **Supplier A** wins. Within one supplier's list, the first hotel at the lowest price wins.
2. ">5s" means **5 seconds per supplier in total, including retries** (`scheduleToCloseTimeout`). After that the supplier is skipped and its activity is cancelled.
3. The "retry policy" is **3 attempts** with 300ms then 600ms waits.
4. "User cancels" means the user clicks **Cancel**. That aborts the HTTP request; the backend notices the disconnect and cancels the workflow. Activities heartbeat and abort their supplier calls.
5. **Whole search over 15s** (e.g. worker down) → HTTP 504. **Both fail** → HTTP 502 with an error message. **Both empty** → "No hotels found". **One fails and the other is empty** → "No hotels found" with that supplier listed in `unavailableSuppliers`.
6. A supplier **timeout** and a **user cancel** are handled differently: a timeout skips the supplier, while a cancel stops the whole workflow.
7. `price` is the **total price for the stay in INR**. The response and UI also show the number of nights.
8. Dates are `YYYY-MM-DD`, and check-out must be at least one night after check-in. The UI also blocks past dates.
9. Besides the required name, price and supplier, the UI shows the other supplier's cheapest price and the number of nights.

## Known limitations

- **15s wait when no worker runs:** if the Temporal Worker isn't running, a search waits for the full 15s workflow timeout before the 504 error appears.
- **Shared mock state:** supplier behaviour is in memory and global, so every user of the mock sees the same mode, and it resets when the mock restarts.
- **Fixed demo catalogue:** 25 cities with made-up hotels and prices; any other city returns no hotels.
- **City list kept in two places:** the type-ahead list (`frontend/src/cities.ts`) is a copy of the catalogue's city names, so a new city must be added to both.
- **Restart after data changes:** the mock server doesn't reload code changes. After editing the catalogue, restart `npm run mock`.
- **Only the cheapest hotel is returned**, not a list. There's no paging, sorting or filters.
- **Frontend tests:** the frontend has no automated tests. It was checked by hand and with headless browser screenshots.
- **Duplicated types:** the frontend repeats the backend's response types instead of sharing a package.
- **Past dates:** the API doesn't reject past check-in dates; only the UI date picker prevents them.
- **Development setup only:** the backend and worker run with `tsx`, and there's no production build, Docker setup, authentication or rate limiting.
- **Retry timing:** retries take about 2s in practice for two failures, a little more than the configured waits, because of server scheduling. That's still well inside the 5s budget.
- **Jest exit delay:** after the workflow tests, Jest prints "did not exit one second after the test run" and exits a few seconds later. Temporal's native runtime shuts down a moment after the test server.
- **`npm audit` warnings:** it reports moderate advisories in Jest's development-only dependencies. Fixing them needs a breaking Jest upgrade.

## Project structure

```
mock-suppliers/src/   server.ts (routes) · catalog.ts (hotel data) · behavior.ts (modes)
backend/src/
  types.ts · config.ts
  temporal/           workflows.ts · activities.ts · pickCheapest.ts · worker.ts
  api/                app.ts (route) · validation.ts · server.ts
backend/test/         pickCheapest · activities · workflow · api tests
frontend/src/         App.tsx · api.ts · format.ts · styles.css
                      components/SearchForm.tsx · components/ResultCard.tsx
```
