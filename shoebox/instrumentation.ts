// Runs once when the server starts. The check itself is Node-only, so it lives
// in its own file, loaded only on the Node.js runtime (Next.js's pattern).
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./instrumentation-node');
  }
}
