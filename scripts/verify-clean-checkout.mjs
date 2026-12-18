// Verify the exact working source without inheriting dependencies, keys or data.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const root = process.cwd();
const destination = fs.mkdtempSync(path.join(os.tmpdir(), 'carly-clean-checkout-'));
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
const report = { recordedAt: new Date().toISOString(), mode: 'CLEAN_WORKING_SOURCE_SNAPSHOT', boundary: 'Includes uncommitted source. Not a remote clone or proof that changes are published.', destination, checks: [], pass: true };
for (const file of new Set(files)) {
  const source = path.join(root, file);
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) continue;
  const target = path.join(destination, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
}
for (const args of [['ci', '--no-audit', '--no-fund'], ['run', 'lint'], ['test'], ['run', 'build'], ['run', 'check-claims']]) {
  const start = Date.now();
  const result = spawnSync('npm', args, { cwd: destination, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
  report.checks.push({ command: ['npm', ...args].join(' '), exitCode: result.status, durationMs: Date.now() - start, stdout: result.stdout, stderr: result.stderr, error: result.error?.message });
  console.log(`${result.status === 0 ? 'PASS' : 'FAIL'} npm ${args.join(' ')}`);
  if (result.status !== 0) { report.pass = false; break; }
}
fs.writeFileSync(path.join(root, 'fixtures/clean_checkout.json'), JSON.stringify(report, null, 2) + '\n');
if (!report.pass) process.exitCode = 1;
