// The live demo's settings, read from the server's environment. Off unless
// DEMO_MODE=true: a cloned Stagecall behaves as before. Only the hosted demo at
// stagecall.norbix.io switches it on. No password from here ever reaches the
// browser: the demo sign-in happens in app/api/demo-login on the server.

const read = (name: string, env: NodeJS.ProcessEnv) => env[name]?.trim() || '';

const num = (name: string, fallback: number, env: NodeJS.ProcessEnv) => {
  const n = Number(read(name, env));
  return Number.isFinite(n) && n >= 0 && read(name, env) !== '' ? n : fallback;
};

export type DemoLogin = 'viewer' | 'manager';

export interface DemoSettings {
  on: boolean;
  /** "Create your own account" on the sign-in page (off until the owner decides the own scope). */
  allowSignUp: boolean;
  /** AI steps a visitor may start per day. Stagecall has no AI step; kept for the shared pattern. */
  aiStepsPerDay: number;
  /** Files a visitor may add, and the largest one, in MB. */
  maxFilesPerUser: number;
  maxFileMb: number;
}

export function demoSettings(
  env: NodeJS.ProcessEnv = process.env,
): DemoSettings {
  return {
    on: read('DEMO_MODE', env) === 'true',
    allowSignUp: read('DEMO_ALLOW_SIGN_UP', env) === 'true',
    aiStepsPerDay: num('DEMO_AI_STEPS_PER_DAY', 10, env),
    maxFilesPerUser: num('DEMO_MAX_FILES_PER_USER', 20, env),
    maxFileMb: num('DEMO_MAX_FILE_MB', 5, env),
  };
}

/** The demo login's email and password, from env; null when not set. */
export function demoCredentials(
  who: DemoLogin,
  env: NodeJS.ProcessEnv = process.env,
): { email: string; password: string } | null {
  const key = who === 'viewer' ? 'DEMO_VIEWER' : 'DEMO_MANAGER';
  const email = read(`${key}_EMAIL`, env);
  const password = read(`${key}_PASSWORD`, env);
  return email && password ? { email, password } : null;
}

/**
 * How a ticket is paid. In demo mode always "imitated": the purchase goes
 * straight to paid, no payment provider is called and no key is needed.
 * Otherwise "stripe" when a Stripe Payment Link is set, else "reserve-only".
 */
export type PaymentsMode = 'imitated' | 'stripe' | 'reserve-only';

export function paymentsMode(
  env: NodeJS.ProcessEnv = process.env,
): PaymentsMode {
  if (read('DEMO_MODE', env) === 'true') return 'imitated';
  return read('TICKET_PAYMENT_LINK', env) ? 'stripe' : 'reserve-only';
}

/**
 * Problems that must stop a demo server from starting: in demo mode only test
 * payment settings are allowed (a live Stripe key, or a Payment Link that is
 * not a test-mode one).
 */
export function demoStartProblems(
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  if (read('DEMO_MODE', env) !== 'true') return [];
  const problems: string[] = [];
  for (const [name, value] of Object.entries(env)) {
    if (/PAYMENT|STRIPE/i.test(name) && /^(sk|rk|pk)_live_/.test(value ?? '')) {
      problems.push(
        `${name} holds a live payment key; the demo takes test keys only.`,
      );
    }
  }
  const link = read('TICKET_PAYMENT_LINK', env);
  if (
    link &&
    /buy\.stripe\.com\//.test(link) &&
    !/buy\.stripe\.com\/test_/.test(link)
  ) {
    problems.push(
      'TICKET_PAYMENT_LINK is a live Stripe Payment Link; the demo takes none (its purchases are imitated).',
    );
  }
  return problems;
}
