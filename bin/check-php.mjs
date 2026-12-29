import { spawnSync } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
async function phpFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await phpFiles(file));
    else if (entry.name.endsWith('.php')) files.push(file);
  }
  return files;
}
let count = 0;
for (const folder of ['server', 'bin', 'database', 'tests']) {
  for (const file of await phpFiles(path.join(root, folder))) {
    const result = spawnSync(process.env.PHP_BINARY || 'php', ['-l', file], { encoding: 'utf8', windowsHide: true });
    if (result.error || result.status !== 0) {
      console.error(`FAIL: PHP syntax check for ${path.relative(root, file)}. Check PHP and the file locally.`);
      process.exit(1);
    }
    count++;
  }
}
console.log(`PASS: PHP syntax checks (${count} files).`);
