import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(process.cwd());
const ignoredDirs = new Set(['node_modules', '.git', 'client', 'server', 'extra-files']);
const testFiles = [];

for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
  if (!entry.isDirectory() || ignoredDirs.has(entry.name)) continue;
  const testsDir = path.join(rootDir, entry.name, 'tests');
  if (!fs.existsSync(testsDir)) continue;
  for (const file of fs.readdirSync(testsDir)) {
    if (file.endsWith('.test.js')) {
      testFiles.push(path.join(entry.name, 'tests', file));
    }
  }
}

if (testFiles.length === 0) {
  console.log('No feature test suites present on this branch (base only).');
  process.exit(0);
}

const result = spawnSync(process.execPath, ['--test', ...testFiles], {
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
