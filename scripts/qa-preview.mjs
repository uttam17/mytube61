import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const script = resolve(dirname(fileURLToPath(import.meta.url)), '../tests/e2e/qa-preview.mjs');
const child = spawn(process.execPath, [script], { stdio: 'inherit', env: process.env });
child.on('exit', (code) => {
  process.exit(code ?? 1);
});
