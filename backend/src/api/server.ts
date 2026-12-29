import { Client, Connection } from '@temporalio/client';
import { config } from '../config';
import { createApp } from './app';

async function run() {
  const connection = await Connection.connect({ address: config.temporalAddress });
  const client = new Client({ connection, namespace: config.temporalNamespace });

  createApp(client.workflow, config.taskQueue).listen(config.apiPort, () => {
    console.log(`API listening on http://localhost:${config.apiPort}`);
  });
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
