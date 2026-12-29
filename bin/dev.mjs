import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.env.PORT ?? 8000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PORT must be an integer between 1 and 65535.');
  process.exit(1);
}
for (const [file, remedy] of [
  ['dist/index.html', 'npm.cmd run build'],
  ['server/config/local.php', 'npm.cmd run setup:local'],
]) {
  if (!existsSync(path.join(root, file))) {
    console.error(`Run ${remedy} first.`);
    process.exit(1);
  }
}
const child = spawn(process.env.PHP_BINARY || 'php', [
  '-d', 'display_errors=0', '-d', 'display_startup_errors=0',
  '-d', 'log_errors=0', '-d', 'expose_php=0',
  '-S', `127.0.0.1:${port}`, '-t', path.join(root, 'dist'),
  path.join(root, 'server/router.php'),
], { cwd: root, stdio: 'inherit', windowsHide: true });
child.on('error', () => {
  console.error('PHP could not start. Check PHP on PATH or set PHP_BINARY to php.exe.');
  process.exitCode = 1;
});
child.on('exit', code => { process.exitCode = code ?? 0; });
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => { child.kill(); });
}
