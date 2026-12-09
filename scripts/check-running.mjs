#!/usr/bin/env node
/**
 * Checks that every locally running Haiil service responds.
 *
 * Usage: node scripts/check-running.mjs
 */
const targets = [
  ['Backend API', 'http://localhost:4000/health'],
  ['Admin proxy', 'http://localhost:4001/'],
  ['Public proxy', 'http://localhost:4002/'],
  ['General admin', 'http://localhost:3001/'],
  ['Nutrition admin', 'http://localhost:3002/'],
  ['Exercise admin', 'http://localhost:3003/'],
  ['Nutrition API', 'http://localhost:5000/api/health'],
  ['Exercise API', 'http://localhost:5001/api/health'],
  ['Marketplace', 'http://localhost:3004/'],
  ['Gym OS', 'http://localhost:3005/'],
  ['Mobile app (web)', 'http://localhost:3006/'],
  ['Landing page', 'http://localhost:8080/'],
];

let failed = 0;

await Promise.all(
  targets.map(async ([name, url]) => {
    const started = Date.now();
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      let res;
      try {
        res = await fetch(url, { signal: controller.signal });
      } finally {
        clearTimeout(timeout);
      }
      const ms = Date.now() - started;
      if (res.status >= 200 && res.status < 400) {
        console.log(`PASS  ${name.padEnd(20)} ${url}  (HTTP ${res.status}, ${ms}ms)`);
      } else {
        failed += 1;
        console.log(`FAIL  ${name.padEnd(20)} ${url}  (HTTP ${res.status})`);
      }
    } catch (error) {
      failed += 1;
      console.log(`FAIL  ${name.padEnd(20)} ${url}  (${error.message})`);
    }
  }),
);

console.log('');
if (failed > 0) {
  console.error(`${failed} service(s) not responding yet. They may still be compiling.`);
  process.exit(1);
}
console.log('All services are responding.');
