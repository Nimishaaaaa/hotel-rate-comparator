// Not imported by workflow code: workflows run in a sandbox without process.env.
export const config = {
  temporalAddress: process.env.TEMPORAL_ADDRESS ?? 'localhost:7233',
  temporalNamespace: process.env.TEMPORAL_NAMESPACE ?? 'default',
  taskQueue: 'hotel-search',
  supplierBaseUrl: process.env.SUPPLIER_BASE_URL ?? 'http://localhost:4000',
  apiPort: Number(process.env.PORT ?? 3001),
};
