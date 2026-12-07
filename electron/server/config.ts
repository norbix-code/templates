// Everything the server reads from the environment (.env.local / .env, see
// .env.example). Nothing here reaches the browser except /api/config.

const env = process.env;

type Env = Record<string, string | undefined>;

/** DEMO_MODE=true: the hosted live demo (docs/demo-checkout.md). Off for a cloned template. */
export const demoMode = (e: Env) => e.DEMO_MODE === 'true';

/** How the shop takes payments. The demo never calls a payment provider. */
export const paymentsMode = (e: Env) =>
  !demoMode(e) && e.PAYMENTS === 'norbix'
    ? ('norbix' as const)
    : ('simulated' as const);

/** Why the server must not start with these settings (undefined: it may). */
export const startupProblem = (e: Env) =>
  demoMode(e) && e.PAYMENT_TEST_MODE === 'false'
    ? 'DEMO_MODE=true with PAYMENT_TEST_MODE=false: the demo never runs with live payment keys. Remove one of the two.'
    : undefined;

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
  /** The hosted live demo: checkout imitates the payment and goes straight to "paid". */
  demo: demoMode(env),
  /** simulated: the pay button marks the order paid (and says so). norbix: Norbix Payments. */
  payments: paymentsMode(env),
  paymentIntegrationId: env.PAYMENT_INTEGRATION_ID ?? '',
  /** Neopay or Montonio: Norbix's own payment-order checkout works with these two. */
  paymentProvider: env.PAYMENT_PROVIDER || 'Montonio',
  /** The connected provider runs on its sandbox keys (the default): the shop says "test mode". */
  paymentTestMode: env.PAYMENT_TEST_MODE !== 'false',
  staffRoleId: env.STAFF_ROLE_ID ?? '',
  /** The files storage the makers' print files and code are in (setup writes it). */
  filesIntegrationId: env.FILES_INTEGRATION_ID ?? '',
  orderPaidWorkflowId: env.ORDER_PAID_WORKFLOW_ID ?? '',
  releaseOrderWorkflowId: env.RELEASE_ORDER_WORKFLOW_ID ?? '',
  boxOrderWorkflowId: env.BOX_ORDER_WORKFLOW_ID ?? '',
  /** Unpaid orders keep their stock this long (then the Scheduler gives it back). */
  holdHours: Number(env.HOLD_HOURS || 72),
};

export const norbixReady = () => !!(settings.projectId && settings.apiKey);
