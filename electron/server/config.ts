// Everything the server reads from the environment (.env.local / .env, see
// .env.example). Nothing here reaches the browser except /api/config.

const env = process.env;

export const settings = {
  projectId: env.PROJECT_ID ?? '',
  apiKey: env.API_KEY ?? '',
  norbixEnv: env.NORBIX_ENV || undefined,
  port: Number(env.PORT || 3215),
  host: env.HOST || (env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'),
  appUrl: (env.APP_URL || `http://localhost:${env.PORT || 3215}`).replace(
    /\/$/,
    '',
  ),
  production: env.NODE_ENV === 'production',
  /** simulated: the pay button marks the order paid (and says so). norbix: Norbix Payments. */
  payments:
    env.PAYMENTS === 'norbix' ? ('norbix' as const) : ('simulated' as const),
  paymentIntegrationId: env.PAYMENT_INTEGRATION_ID ?? '',
  /** Neopay or Montonio: Norbix's own payment-order checkout works with these two. */
  paymentProvider: env.PAYMENT_PROVIDER || 'Montonio',
  /** The connected provider runs on its sandbox keys (the default): the shop says "test mode". */
  paymentTestMode: env.PAYMENT_TEST_MODE !== 'false',
  staffRoleId: env.STAFF_ROLE_ID ?? '',
  /** The files storage the makers' print files and code are in (setup writes it). */
  filesIntegrationId: env.FILES_INTEGRATION_ID ?? '',
  /** Dev only: link the pictures in photos.preview.local.json (server/preview.ts). */
  previewPhotos: env.PREVIEW_PHOTOS === 'true',
  orderPaidWorkflowId: env.ORDER_PAID_WORKFLOW_ID ?? '',
  releaseOrderWorkflowId: env.RELEASE_ORDER_WORKFLOW_ID ?? '',
  boxOrderWorkflowId: env.BOX_ORDER_WORKFLOW_ID ?? '',
  /** Unpaid orders keep their stock this long (then the Scheduler gives it back). */
  holdHours: Number(env.HOLD_HOURS || 72),
};

export const norbixReady = () => !!(settings.projectId && settings.apiKey);
