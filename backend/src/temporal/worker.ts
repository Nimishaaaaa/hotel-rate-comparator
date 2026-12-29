import { NativeConnection, Worker } from '@temporalio/worker';
import { config } from '../config';
import { createActivities } from './activities';

async function run() {
  const connection = await NativeConnection.connect({ address: config.temporalAddress });
  const worker = await Worker.create({
    connection,
    namespace: config.temporalNamespace,
    taskQueue: config.taskQueue,
    workflowsPath: require.resolve('./workflows'),
    activities: createActivities(config.supplierBaseUrl),
  });
  console.log(`Worker polling task queue "${config.taskQueue}" on ${config.temporalAddress}`);
  await worker.run();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
