// The live demo's settings, read from the server's environment. Off unless
// DEMO_MODE=true: a cloned Benchwise behaves as before. Only the hosted demo
// at benchwise.norbix.io switches it on. No password from here ever reaches
// the browser: the demo sign-in happens in app/api/demo-login on the server.

/** The server's environment, or a plain object in tests. */
type Env = Record<string, string | undefined>;

const read = (name: string, env: Env) => env[name]?.trim() || '';

const num = (name: string, fallback: number, env: Env) => {
  const n = Number(read(name, env));
  return Number.isFinite(n) && n >= 0 && read(name, env) !== '' ? n : fallback;
};

export type DemoLogin = 'viewer' | 'manager';

export interface DemoSettings {
  on: boolean;
  /** "Create your own account" on the sign-in page (off until the owner decides the own scope). */
  allowSignUp: boolean;
  /** CVs (one AI step each) one visitor may send per day through the demo careers page. */
  aiStepsPerDay: number;
  /** CVs all visitors together may send per day: the cap on the demo's AI cost. */
  aiStepsTotalPerDay: number;
  /** Kept for the shared pattern: in the demo a visitor uploads no file of their own. */
  maxFilesPerUser: number;
  maxFileMb: number;
}

export function demoSettings(env: Env = process.env): DemoSettings {
  return {
    on: read('DEMO_MODE', env) === 'true',
    allowSignUp: read('DEMO_ALLOW_SIGN_UP', env) === 'true',
    aiStepsPerDay: num('DEMO_AI_STEPS_PER_DAY', 10, env),
    aiStepsTotalPerDay: num('DEMO_AI_STEPS_TOTAL_PER_DAY', 100, env),
    maxFilesPerUser: num('DEMO_MAX_FILES_PER_USER', 20, env),
    maxFileMb: num('DEMO_MAX_FILE_MB', 5, env),
  };
}

/** The demo login's email and password, from env; null when not set. */
export function demoCredentials(
  who: DemoLogin,
  env: Env = process.env,
): { email: string; password: string } | null {
  const key = who === 'viewer' ? 'DEMO_VIEWER' : 'DEMO_MANAGER';
  const email = read(`${key}_EMAIL`, env);
  const password = read(`${key}_PASSWORD`, env);
  return email && password ? { email, password } : null;
}

/**
 * Problems that must stop a demo server from starting: in demo mode only test
 * payment keys are allowed (Benchwise has no payments; the rule is shared).
 */
export function demoStartProblems(env: Env = process.env): string[] {
  if (read('DEMO_MODE', env) !== 'true') return [];
  const problems: string[] = [];
  for (const [name, value] of Object.entries(env)) {
    if (/PAYMENT|STRIPE/i.test(name) && /^(sk|rk|pk)_live_/.test(value ?? '')) {
      problems.push(
        `${name} holds a live payment key; the demo takes test keys only.`,
      );
    }
  }
  return problems;
}
