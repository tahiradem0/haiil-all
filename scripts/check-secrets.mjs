#!/usr/bin/env node
/**
 * Fails CI when a credential-looking value is committed to the repository.
 *
 * Scans git-tracked files only (so local .env files are ignored), skips
 * binaries, and never prints the matched secret — only file, line and rule.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const RULES = [
  { name: 'postgres-url-with-password', re: /postgres(?:ql)?:\/\/[^\s"'`]+:[^\s"'`@]+@[^\s"'`]+/ },
  { name: 'chapa-key', re: /\bCHA(?:SEC|PUB)K-[A-Za-z0-9]{8,}/ },
  { name: 'resend-key', re: /\bre_[A-Za-z0-9_]{20,}/ },
  { name: 'aws-access-key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'google-api-key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: 'stripe-live-key', re: /\bsk_live_[0-9A-Za-z]{20,}/ },
  { name: 'neon-password', re: /\bnpg_[A-Za-z0-9]{10,}\b/ },
  {
    name: 'weak-superadmin-password',
    re: /^\s*SUPERADMIN_PASSWORD\s*=\s*(?:123|password|admin|superadmin|superadminpassword)\s*$/im,
  },
];

const PLACEHOLDER = /replace[-_]?with|your[-_<]|example\.com|localhost|127\.0\.0\.1|\bdummy\b|xxxx|<[^>]+>|user:password|CHASECK[-_]TEST/i;
const BINARY_EXT = /\.(png|jpe?g|gif|webp|ico|pdf|zip|gz|tgz|woff2?|ttf|eot|mp4|mp3|wav|wasm|node|so|dll|exe|class|jar|map)$/i;
const MAX_BYTES = 2 * 1024 * 1024;

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);

const findings = [];

for (const file of files) {
  if (BINARY_EXT.test(file) || file.startsWith('.git/')) continue;
  let content;
  try {
    content = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  if (content.length > MAX_BYTES) continue;

  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (PLACEHOLDER.test(line)) continue;
    for (const rule of RULES) {
      if (rule.re.test(line)) {
        findings.push({ file, line: i + 1, rule: rule.name });
        break;
      }
    }
  }
}

if (findings.length > 0) {
  console.error('Potential secrets detected in tracked files:');
  for (const finding of findings) {
    console.error(`  - ${finding.file}:${finding.line} [${finding.rule}]`);
  }
  console.error(
    '\nRemove the value, move it to environment variables, and rotate the credential.',
  );
  process.exit(1);
}

console.log(`Secret scan passed (${files.length} tracked files checked).`);
