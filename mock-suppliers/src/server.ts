import express, { Request, Response } from 'express';
import { countNights, findHotels, SupplierId } from './catalog';
import { getBehavior, MODES, Mode, resetBehaviors, setBehavior, shouldFailNow } from './behavior';

const PORT = Number(process.env.PORT ?? 4000);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hotelsHandler(supplier: SupplierId) {
  return async (req: Request, res: Response) => {
    const city = String(req.query.city ?? '');
    const checkIn = String(req.query.checkIn ?? '');
    const checkOut = String(req.query.checkOut ?? '');
    const behavior = getBehavior(supplier);
    const tag = `[Supplier ${supplier}] city="${city}" mode=${behavior.mode}`;
    const startedAt = Date.now();

    // Shows in the log when the backend really stops a slow request (timeout or user cancel).
    let callerGone = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        callerGone = true;
        console.log(`${tag} -> caller disconnected after ${Date.now() - startedAt}ms`);
      }
    });

    if (behavior.mode === 'error' || (behavior.mode === 'flaky' && shouldFailNow(supplier))) {
      console.log(`${tag} -> 500`);
      res.status(500).json({ error: `Supplier ${supplier} internal error` });
      return;
    }

    if (behavior.mode === 'delay' || behavior.mode === 'timeout') {
      await sleep(behavior.delayMs);
      if (callerGone) return;
    }

    const hotels = behavior.mode === 'empty' ? [] : findHotels(supplier, city, countNights(checkIn, checkOut));
    console.log(`${tag} -> 200 with ${hotels.length} hotels after ${Date.now() - startedAt}ms`);
    res.json({ hotels });
  };
}

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/supplierA/hotels', hotelsHandler('A'));
  app.get('/supplierB/hotels', hotelsHandler('B'));

  // Admin endpoints exist only to switch behaviours during a demo.
  app.get('/admin/behavior', (_req, res) => {
    res.json({ A: getBehavior('A'), B: getBehavior('B') });
  });

  app.post('/admin/behavior', (req, res) => {
    const { supplier, mode, delayMs, failTimes } = req.body ?? {};
    if (supplier !== 'A' && supplier !== 'B') {
      res.status(400).json({ error: 'supplier must be "A" or "B"' });
      return;
    }
    if (!MODES.includes(mode)) {
      res.status(400).json({ error: `mode must be one of: ${MODES.join(', ')}` });
      return;
    }
    const behavior = setBehavior(supplier, mode as Mode, { delayMs, failTimes });
    console.log(`[admin] Supplier ${supplier} behavior set to`, behavior);
    res.json({ supplier, ...behavior });
  });

  app.post('/admin/reset', (_req, res) => {
    resetBehaviors();
    console.log('[admin] both suppliers reset to normal');
    res.json({ A: getBehavior('A'), B: getBehavior('B') });
  });

  return app;
}

if (require.main === module) {
  createApp().listen(PORT, () => {
    console.log(`Mock suppliers listening on http://localhost:${PORT}`);
  });
}
