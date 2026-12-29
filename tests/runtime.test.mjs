import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { request } from 'node:http';
import { mkdtemp, mkdir, cp, readFile, writeFile, realpath, rm, symlink, unlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolvePublicFile } from '../scripts/public-files.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const php = process.env.PHP_BINARY || 'php';
const pages = ['index.html', 'membership.html', 'about.html', 'contact.html'];
const denied = [
  '/server/config/local.php', '/server/config/example.php', '/server/router.php',
  '/database/migrations/', '/bin/setup.php', '/storage/logs/application.log',
  '/package.json', '/.env', '/.git/config', '/.nojekyll', '/css/input.css',
  '/admin/users', '/api/unknown', '/missing.html',
  '/index.html/extra', '/INDEX.HTML', '/assets/escape/fake.txt',
  '/assets/fixture.php', '/assets/private.env', '/assets/.hidden.txt',
  '/../server/config/local.php', '/%2e%2e/server/config/local.php',
  '/%252e%252e/server/config/local.php', '/assets/%2e%2e/%2e%2e/package.json',
  '/assets\\escape\\fake.txt', '/css/styles.css::$DATA', '/css/styles.css.',
  '//server/config/local.php', '/assets//fake.txt', '/assets/NUL.txt',
  '/assets/file%00.txt', '/assets/%ZZ.txt', '/assets/%ff.txt',
];

async function temporaryProject() {
  return mkdtemp(path.join(os.tmpdir(), 'titan-yard-part01-'));
}

async function removeTemporaryProject(directory) {
  // Verify the absolute target before recursive removal, including on Windows.
  const target = await realpath(directory);
  const temp = await realpath(os.tmpdir());
  assert.equal(path.dirname(target).toLowerCase(), temp.toLowerCase());
  assert.match(path.basename(target), /^titan-yard-part01-/);
  await rm(target, { recursive: true });
}

async function availablePort() {
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  return port;
}

function httpRequest(port, pathname, method = 'GET') {
  // Preserve raw paths for containment tests; URL() would normalize dot segments.
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path: pathname, method }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        const bytes = Buffer.concat(chunks);
        resolve({ status: res.statusCode, headers: res.headers, bytes, body: bytes.toString() });
      });
    });
    req.setTimeout(3000, () => req.destroy(new Error('Local request timed out.')));
    req.on('error', reject);
    req.end();
  });
}

async function startServer(command, args, cwd, port) {
  const child = spawn(command, args, {
    cwd, env: { ...process.env, PORT: String(port) }, stdio: 'ignore', windowsHide: true,
  });
  let startupError;
  child.on('error', error => { startupError = error; });
  const stop = async () => {
    if (child.exitCode !== null || child.signalCode !== null || !child.pid) return;
    const closed = once(child, 'close');
    child.kill();
    await closed;
  };
  try {
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      if (startupError) throw new Error('Local runtime could not start. Check PHP/Node installation.');
      if (child.exitCode !== null) throw new Error('Local runtime exited before becoming ready.');
      try {
        await httpRequest(port, '/');
        return stop;
      } catch {
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    }
    throw new Error('Local runtime startup timed out.');
  } catch (error) {
    await stop();
    throw error;
  }
}

test('PHP and static preview preserve pages and enforce the public boundary', async t => {
  const fixture = await temporaryProject();
  const publicRoot = path.join(fixture, 'dist');
  let unlinkEscape;
  try {
    await cp(path.join(root, 'dist'), publicRoot, { recursive: true });
    await mkdir(path.join(fixture, 'server/config'), { recursive: true });
    await mkdir(path.join(fixture, 'bin'));
    await cp(path.join(root, 'server/src'), path.join(fixture, 'server/src'), { recursive: true });
    await cp(path.join(root, 'server/views'), path.join(fixture, 'server/views'), { recursive: true });
    for (const name of ['router.php', 'bootstrap.php', 'config/example.php']) {
      await cp(path.join(root, 'server', name), path.join(fixture, 'server', name));
    }
    await cp(path.join(root, 'bin/setup.php'), path.join(fixture, 'bin/setup.php'));
    await cp(path.join(root, 'scripts'), path.join(fixture, 'scripts'), { recursive: true });

    const setup = spawnSync(php, ['bin/setup.php'], { cwd: fixture, encoding: 'utf8', windowsHide: true });
    assert.equal(setup.status, 0, 'Local setup succeeds without a database connection');
    const configFile = path.join(fixture, 'server/config/local.php');
    const settings = await readFile(configFile, 'utf8');
    const again = spawnSync(php, ['bin/setup.php'], { cwd: fixture, encoding: 'utf8', windowsHide: true });
    assert.equal(again.status, 0);
    assert.equal(await readFile(configFile, 'utf8'), settings, 'Repeated setup preserves local settings');

    await mkdir(path.join(fixture, 'private'));
    await writeFile(path.join(fixture, 'private/fake.txt'), 'FICTITIOUS_PRIVATE_FIXTURE');
    await writeFile(path.join(publicRoot, 'assets/fixture.php'), '<?php echo "MUST_NOT_EXECUTE";');
    await writeFile(path.join(publicRoot, 'assets/private.env'), 'FICTITIOUS_ONLY=true');
    await writeFile(path.join(publicRoot, 'assets/.hidden.txt'), 'FICTITIOUS_ONLY');
    const escape = path.join(publicRoot, 'assets/escape');
    await symlink(path.join(fixture, 'private'), escape, process.platform === 'win32' ? 'junction' : 'dir');
    unlinkEscape = () => unlink(escape);
    assert.equal(await resolvePublicFile(publicRoot, '/assets/escape/fake.txt'), null);
    for (const pathname of denied) {
      assert.equal(await resolvePublicFile(publicRoot, pathname), null, pathname);
    }

    const runtimes = [
      ['PHP', port => [php, ['-d', 'display_errors=0', '-d', 'log_errors=0', '-d', 'expose_php=0',
        '-S', `127.0.0.1:${port}`, '-t', publicRoot, path.join(fixture, 'server/router.php')]]],
      ['static', () => [process.execPath, [path.join(fixture, 'scripts/serve.mjs')]]],
    ];
    for (const [name, command] of runtimes) {
      await t.test(name, async () => {
        const port = await availablePort();
        const [executable, args] = command(port);
        const stop = await startServer(executable, args, fixture, port);
        const expectedPage = async page => {
          const source = await readFile(path.join(root, 'dist', page), 'utf8');
          return name === 'PHP' ? source.replace('data-site-mode="preview"', 'data-site-mode="connected"') : source;
        };
        try {
          for (const page of pages) {
            const response = await httpRequest(port, `/${page}?plan=performance&billing=annual`);
            assert.equal(response.status, 200, page);
            assert.equal(response.body, await expectedPage(page));
            assert.match(response.headers['content-type'], /^text\/html/);
            assert.equal(response.headers['x-content-type-options'], 'nosniff');
          }
          const home = await httpRequest(port, '/');
          assert.equal(home.status, 200);
          assert.equal(home.body, await expectedPage('index.html'));
          for (const asset of ['/css/styles.css', '/js/main.js', '/assets/images/hero-1280.webp',
            '/assets/fonts/manrope.woff2', '/assets/logos/favicon.svg', '/LICENSE-LUCIDE.txt']) {
            const response = await httpRequest(port, asset);
            assert.equal(response.status, 200, asset);
            assert.deepEqual(response.bytes, await readFile(path.join(root, 'dist', asset.slice(1))), asset);
          }
          for (const pathname of denied) {
            const response = await httpRequest(port, pathname);
            assert.ok([400, 404].includes(response.status), `${name}: denied ${pathname}`);
            assert.doesNotMatch(response.body, /FICTITIOUS|MUST_NOT_EXECUTE|timezone|Stack trace/);
          }
          const head = await httpRequest(port, '/index.html', 'HEAD');
          assert.equal(head.status, 200);
          assert.equal(head.body, '');
          assert.equal((await httpRequest(port, '/contact.html', 'POST')).status, 405);

          const health = await httpRequest(port, '/api/health');
          for (const route of ['/admin', '/admin/']) {
            const workspace = await httpRequest(port, route);
            assert.equal(workspace.status, name === 'PHP' ? 303 : 404);
            if (name === 'PHP') assert.equal(workspace.headers.location, '/admin/login');
          }
          const login = await httpRequest(port, '/admin/login');
          assert.equal(login.status, name === 'PHP' ? 200 : 404);
          if (name === 'PHP') {
            assert.match(login.body, /Staff sign in/);
            const formToken = login.body.match(/name="csrf" value="([a-f0-9]+)"/)[1];
            const response = await fetch('http://127.0.0.1:' + port + '/admin/login', {
              method: 'POST',
              headers: { Cookie: login.headers['set-cookie'][0].split(';')[0] },
              body: new URLSearchParams({ csrf: formToken, email: 'offline@example.invalid', password: 'sample' }),
            });
            assert.equal(response.status, 503);
            assert.match(await response.text(), /Staff access is temporarily unavailable/);
          }
          assert.equal(health.status, name === 'PHP' ? 200 : 404);
          assert.equal((await httpRequest(port, '/js/demo-catalog.json')).status, name === 'PHP' ? 404 : 200);
          for (const endpoint of ['/api/plans', '/api/public/settings']) {
            const publicData = await httpRequest(port, endpoint);
            assert.equal(publicData.status, name === 'PHP' ? 503 : 404);
            if (name === 'PHP') {
              assert.deepEqual(JSON.parse(publicData.body), { error: 'Service unavailable' });
              const deniedMethod = await httpRequest(port, endpoint, 'POST');
              assert.equal(deniedMethod.status, 405);
              assert.equal(deniedMethod.headers.allow, 'GET');
            }
          }
          if (name === 'PHP') {
            assert.deepEqual(JSON.parse(health.body), { status: 'ok' });
            assert.match(health.headers['content-type'], /^application\/json/);
            assert.equal(health.headers['x-powered-by'], undefined);
            for (const method of ['POST', 'PUT', 'DELETE', 'OPTIONS', 'HEAD']) {
              const response = await httpRequest(port, '/api/health', method);
              assert.equal(response.status, 405, method);
              assert.equal(response.headers.allow, 'GET');
            }

            // Corrupt only this disposable fixture, never the user's settings.
            for (const invalid of [
              '<?php throw new RuntimeException("FICTITIOUS_PRIVATE_FIXTURE");',
              '<?php return [];', '<?php return [;',
            ]) {
              await writeFile(configFile, invalid);
              const failed = await httpRequest(port, '/api/health');
              assert.equal(failed.status, 503);
              assert.deepEqual(JSON.parse(failed.body), { error: 'Service unavailable' });
            }
            await unlink(configFile);
            const missing = await httpRequest(port, '/api/health');
            assert.equal(missing.status, 503);
            assert.deepEqual(JSON.parse(missing.body), { error: 'Service unavailable' });
            const log = await readFile(path.join(fixture, 'storage/logs/application.log'), 'utf8');
            assert.match(log, /^(runtime_error\n)+$/);
            await writeFile(configFile, settings);
            assert.equal((await httpRequest(port, '/api/health')).status, 200, 'Recovery after settings are restored');
          }
        } finally {
          await stop();
        }
      });
    }
  } finally {
    if (unlinkEscape) await unlinkEscape();
    await removeTemporaryProject(fixture);
  }
});

test('static export preserves backend files and excludes private directories', async () => {
  const fixture = await temporaryProject();
  try {
    for (const folder of ['static/assets', 'static/css', 'static/js', 'dist', 'server', 'database', 'bin', 'storage']) {
      await mkdir(path.join(fixture, folder), { recursive: true });
    }
    for (const page of pages) await writeFile(path.join(fixture, 'dist', page), '<h1>Fictitious fixture</h1>');
    await writeFile(path.join(fixture, 'static/css/input.css'), '/* source only */');
    await writeFile(path.join(fixture, 'static/css/styles.css'), 'body{}');
    await writeFile(path.join(fixture, 'static/LICENSE-LUCIDE.txt'), 'Test fixture license');
    for (const folder of ['server', 'database', 'bin', 'storage']) {
      await writeFile(path.join(fixture, folder, 'sentinel.txt'), 'PRESERVE_FICTITIOUS_FIXTURE');
    }
    for (let pass = 0; pass < 2; pass++) {
      const result = spawnSync(process.execPath, [path.join(root, 'scripts/export.mjs')], {
        cwd: fixture, encoding: 'utf8', windowsHide: true,
      });
      assert.equal(result.status, 0);
      for (const folder of ['server', 'database', 'bin', 'storage']) {
        assert.equal(await readFile(path.join(fixture, folder, 'sentinel.txt'), 'utf8'), 'PRESERVE_FICTITIOUS_FIXTURE');
        await assert.rejects(readFile(path.join(fixture, 'dist', folder, 'sentinel.txt')), { code: 'ENOENT' });
      }
      await assert.rejects(readFile(path.join(fixture, 'dist/css/input.css')), { code: 'ENOENT' });
      for (const page of pages) assert.match(await readFile(path.join(fixture, 'dist', page), 'utf8'), /Fictitious fixture/);
    }
  } finally {
    await removeTemporaryProject(fixture);
  }
});
