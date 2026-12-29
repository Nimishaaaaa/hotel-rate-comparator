import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { MockActivityEnvironment } from '@temporalio/testing';
import { DefaultLogger } from '@temporalio/worker';
import { ApplicationFailure, CancelledFailure } from '@temporalio/common';
import { createActivities } from '../src/temporal/activities';

const input = { city: 'Paris', checkIn: '2027-01-10', checkOut: '2027-01-12' };

// A tiny stand-in supplier: each test sets `reply` to decide how it answers.
let reply: (req: http.IncomingMessage, res: http.ServerResponse) => void;
let lastRequestUrl = '';
let server: http.Server;
let fetchHotels: ReturnType<typeof createActivities>['fetchHotels'];

beforeAll(async () => {
  server = http.createServer((req, res) => {
    lastRequestUrl = req.url ?? '';
    reply(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  fetchHotels = createActivities(`http://localhost:${port}`).fetchHotels;
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

// Expected failures are logged as warnings; keep test output readable.
const newEnv = () => new MockActivityEnvironment(undefined, { logger: new DefaultLogger('ERROR') });

const sendJson = (res: http.ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

describe('fetchHotels activity (unit)', () => {
  test('success → calls the right supplier URL and returns its hotel list', async () => {
    const hotels = [{ hotelId: 'PAR-1', name: 'Seine View Hotel', price: 8400 }];
    reply = (_req, res) => sendJson(res, 200, { hotels });

    const result = await newEnv().run(fetchHotels, 'A', input);

    expect(result).toEqual(hotels);
    expect(lastRequestUrl).toBe('/supplierA/hotels?city=Paris&checkIn=2027-01-10&checkOut=2027-01-12');
  });

  test('server error (Supplier fails) → throws a normal Error so Temporal retries it', async () => {
    reply = (_req, res) => sendJson(res, 500, { error: 'boom' });

    const run = newEnv().run(fetchHotels, 'B', input);

    await expect(run).rejects.toThrow('Supplier B responded with HTTP 500');
    await expect(run).rejects.not.toBeInstanceOf(ApplicationFailure);
  });

  test('empty response → returns an empty list (not an error)', async () => {
    reply = (_req, res) => sendJson(res, 200, { hotels: [] });

    await expect(newEnv().run(fetchHotels, 'A', input)).resolves.toEqual([]);
  });

  test('invalid response body → throws a non-retryable error', async () => {
    reply = (_req, res) => sendJson(res, 200, { unexpected: true });

    const run = newEnv().run(fetchHotels, 'A', input);

    await expect(run).rejects.toBeInstanceOf(ApplicationFailure);
    await expect(run).rejects.toMatchObject({ nonRetryable: true });
  });

  test('cancellation (user cancel or timeout) → aborts the HTTP request to the supplier', async () => {
    let supplierSawDisconnect!: () => void;
    const disconnected = new Promise<void>((resolve) => (supplierSawDisconnect = resolve));
    // The supplier never answers; it only records when the caller hangs up.
    reply = (_req, res) => res.on('close', () => supplierSawDisconnect());

    const env = newEnv();
    const run = env.run(fetchHotels, 'A', input);
    setTimeout(() => env.cancel(), 200);

    await expect(run).rejects.toBeInstanceOf(CancelledFailure);
    await disconnected;
  });

  test('heartbeats while waiting for a slow supplier', async () => {
    reply = (_req, res) => setTimeout(() => sendJson(res, 200, { hotels: [] }), 1500);
    const env = newEnv();
    let heartbeats = 0;
    env.on('heartbeat', () => heartbeats++);

    await env.run(fetchHotels, 'A', input);

    expect(heartbeats).toBeGreaterThanOrEqual(1);
  });
});
