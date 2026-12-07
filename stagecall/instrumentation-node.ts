// In demo mode a live payment key stops the server: the hosted demo takes test
// keys only (app/lib/demo.ts). Next.js keeps running after an error thrown in
// instrumentation, so the process exits on its own.
import { demoStartProblems } from './app/lib/demo';

const problems = demoStartProblems();
if (problems.length) {
  console.error(`Demo mode cannot start: ${problems.join(' ')}`);
  process.exit(1);
}
