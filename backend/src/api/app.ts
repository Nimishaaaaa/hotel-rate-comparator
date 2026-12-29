import { randomUUID } from 'node:crypto';
import express from 'express';
import {
  ApplicationFailure,
  TimeoutFailure,
  WorkflowClient,
  WorkflowFailedError,
  WorkflowHandle,
} from '@temporalio/client';
import { searchHotelsWorkflow } from '../temporal/workflows';
import { ALL_SUPPLIERS_FAILED } from '../temporal/pickCheapest';
import { parseSearchQuery } from './validation';

// Safety net for the whole search, e.g. when no worker is running. A normal search ends within ~5s.
export const SEARCH_TIMEOUT = '15s';

function isAllSuppliersFailed(err: unknown): boolean {
  return (
    err instanceof WorkflowFailedError &&
    err.cause instanceof ApplicationFailure &&
    err.cause.type === ALL_SUPPLIERS_FAILED
  );
}

function isSearchTimedOut(err: unknown): boolean {
  return err instanceof WorkflowFailedError && err.cause instanceof TimeoutFailure;
}

/** Builds the API. The Temporal client is passed in so tests can supply a fake one. */
export function createApp(workflowClient: WorkflowClient, taskQueue: string) {
  const app = express();

  app.get('/api/search-hotels', async (req, res) => {
    const parsed = parseSearchQuery(req.query);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const workflowId = `search-${randomUUID()}`;
    let handle: WorkflowHandle<typeof searchHotelsWorkflow> | undefined;
    let clientGone = false;

    const cancelWorkflow = () => {
      console.log(`[api] ${workflowId} client disconnected -> cancelling workflow`);
      handle?.cancel().catch((err) => console.error(`[api] ${workflowId} cancel failed`, err));
    };

    // 'close' on res (not req) fires when the connection ends; writableEnded tells us we did not answer yet.
    res.on('close', () => {
      if (res.writableEnded) return;
      clientGone = true;
      cancelWorkflow();
    });

    try {
      handle = await workflowClient.start(searchHotelsWorkflow, {
        taskQueue,
        workflowId,
        args: [parsed.input],
        workflowExecutionTimeout: SEARCH_TIMEOUT,
      });
      // The browser may have left while the workflow was starting.
      if (clientGone) cancelWorkflow();

      const result = await handle.result();
      console.log(`[api] ${workflowId} city="${parsed.input.city}" -> ${result.status}`);
      res.json({ ...result, nights: parsed.nights });
    } catch (err) {
      if (clientGone) {
        console.log(`[api] ${workflowId} stopped after user cancelled`);
        return;
      }
      if (isAllSuppliersFailed(err)) {
        console.log(`[api] ${workflowId} -> both suppliers unavailable`);
        res.status(502).json({ error: 'Both suppliers are unavailable right now. Please try again.' });
        return;
      }
      if (isSearchTimedOut(err)) {
        console.log(`[api] ${workflowId} -> search timed out after ${SEARCH_TIMEOUT}`);
        res.status(504).json({ error: 'The search took too long. Please try again.' });
        return;
      }
      console.error(`[api] ${workflowId} unexpected error`, err);
      res.status(500).json({ error: 'Something went wrong while searching. Please try again.' });
    }
  });

  return app;
}
