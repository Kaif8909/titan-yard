// Run on Windows with the installed MySQL 8 binaries. Everything lives in a fresh temp directory.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { mkdtemp, mkdir, writeFile, readFile, realpath, rm, cp, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { setTimeout as delay } from 'node:timers/promises';

const root = fileURLToPath(new URL('../', import.meta.url));
const temp = await mkdtemp(path.join(tmpdir(), 'titan-staff-'));
const bin = process.env.TITAN_MYSQL_BIN || 'C:/Program Files/MySQL/MySQL Server 8.4/bin';
const mysql = path.join(bin, 'mysql.exe');
const daemon = path.join(bin, 'mysqld.exe');
const secret = () => randomBytes(27).toString('base64url');
const ownerPassword = secret(), setupPassword = secret(), staffPassword = secret(), readerPassword = secret();
const ownerEmail = 'owner@example.invalid';
const managerEmail = 'manager@example.invalid';
const receptionEmail = 'reception@example.invalid';
const managementPassword = secret(), receptionPassword = secret();
async function freePort() {
  const s = createServer();
  s.listen(0, '127.0.0.1');
  await once(s, 'listening');
  const port = s.address().port;
  await new Promise(resolve => s.close(resolve));
  return port;
}
const dbPort = await freePort();
const env = {...process.env, TITAN_DB_PORT:String(dbPort), TITAN_DB_TEST_MODE:'1',
  TITAN_DB_SETUP_USER:'ty_setup', TITAN_DB_SETUP_PASSWORD:setupPassword,
  TITAN_DB_TEST_STAFF_USER:'ty_staff', TITAN_DB_TEST_STAFF_PASSWORD:staffPassword,
  TITAN_DB_TEST_USER:'ty_reader', TITAN_DB_TEST_PASSWORD:readerPassword};
function run(command, args, input, extra = {}, expected = 0) {
  const res = spawnSync(command, args, {cwd:root,input,env:{...env,...extra},encoding:'utf8',windowsHide:true});
  // Never echo command input, cookie headers, passwords, DB logs or raw responses.
  assert.equal(res.status, expected, 'Command status for ' + path.basename(command) + ' ' + (args[0] || ''));
  return res.stdout.trim();
}
const client = ['--no-defaults','-h','127.0.0.1','-P',String(dbPort),'-u','ty_setup','--batch','--skip-column-names'];
function sql(statement) {
  return run(mysql,[...client,'--database=titan_yard_test'],statement,{MYSQL_PWD:setupPassword});
}
let database, server;
let httpPort;
const accounts = new Map();
async function visit(who, route, values) {
  const jar = accounts.get(who) || {};
  const headers = jar.cookie ? {Cookie:jar.cookie} : {};
  const options = {redirect:'manual', headers};
  if (values) {
    options.method = 'POST';
    options.body = new URLSearchParams({csrf:jar.csrf || '',...values});
  }
  const response = await fetch('http://127.0.0.1:' + httpPort + route, options);
  const setCookie = response.headers.get('set-cookie');
  if (setCookie) jar.cookie = setCookie.split(';')[0];
  const html = await response.text();
  const token = html.match(/name="csrf" value="([a-f0-9]+)"/);
  if (token) jar.csrf = token[1];
  accounts.set(who, jar);
  return {status:response.status,location:response.headers.get('location'),html,setCookie};
}
async function login(who,email,password) {
  const form = await visit(who,'/admin/login');
  assert.equal(form.status,200);
  return visit(who,'/admin/login',{email,password});
}
try {
  const data = path.join(temp,'mysql');
  const common = ['--no-defaults','--basedir='+path.dirname(bin),'--datadir='+data];
  run(daemon,[...common,'--initialize','--log-error='+path.join(temp,'init.log')]);
  const init = path.join(temp,'start.sql');
  await writeFile(init,[
    "CREATE USER 'ty_setup'@'127.0.0.1' IDENTIFIED BY '" + setupPassword + "';",
    "GRANT ALL PRIVILEGES ON \u0060titan\\_yard\\_test\u0060.* TO 'ty_setup'@'127.0.0.1' WITH GRANT OPTION;",
    "GRANT SHUTDOWN ON *.* TO 'ty_setup'@'127.0.0.1';",
    "CREATE USER 'ty_staff'@'127.0.0.1' IDENTIFIED BY '" + staffPassword + "';",
    "CREATE USER 'ty_reader'@'127.0.0.1' IDENTIFIED BY '" + readerPassword + "';",
  ].join('\n'),{mode:0o600});
  database = spawn(daemon,[...common,'--bind-address=127.0.0.1','--mysqlx=OFF','--port='+dbPort,
    '--init-file='+init,'--log-error='+path.join(temp,'test.log')],{stdio:'ignore',windowsHide:true});
  let ready = false;
  for(let i=0;i<100;i++) {
    if(database.exitCode !== null) break;
    const probe=spawnSync(mysql,[...client,'--connect-timeout=1','-e','SELECT 1'],{env:{...env,MYSQL_PWD:setupPassword},stdio:'ignore',windowsHide:true});
    if(probe.status===0){ready=true;break;}
    await delay(200);
  }
  assert.ok(ready,'Isolated MySQL started');
  await unlink(init);
  for(const command of ['migrate','migrate','seed','seed']) run('php',['bin/database.php',command,'--test']);
  sql("GRANT SELECT,INSERT,UPDATE ON staff_users TO 'ty_staff'@'127.0.0.1';\n" +
      "GRANT INSERT ON audit_events TO 'ty_staff'@'127.0.0.1';\n" +
      "GRANT SELECT,INSERT,UPDATE,DELETE ON login_limits TO 'ty_staff'@'127.0.0.1';\n" +
      ['plans','plan_features','business_settings'].map(t=>"GRANT SELECT ON "+t+" TO 'ty_reader'@'127.0.0.1';").join('\n'));
  run('php',['tests/database.php']);
  console.log('PASS: repeat migrations, demo seed and Part 02 database checks.');
  const owner = JSON.stringify({name:'Test Owner',email:ownerEmail,password:ownerPassword});
  run('php',['bin/first-owner.php'],owner);
  run('php',['bin/first-owner.php'],owner,{},1);

  const app=path.join(temp,'app');
  await mkdir(path.join(app,'server/config'),{recursive:true});
  for(const name of ['bootstrap.php','router.php','src','views']) {
    await cp(path.join(root,'server',name),path.join(app,'server',name),{recursive:true});
  }
  const local=path.join(app,'server/config/local.php');
  const config=seconds => writeFile(local,"<?php return ['timezone'=>'UTC','log_errors'=>true,'staff_idle_seconds'=>"+seconds+'];');
  await config(1800);
  await cp(path.join(root,'dist'),path.join(app,'dist'),{recursive:true});
  httpPort = await freePort();
  server = spawn('php',['-d','display_errors=0','-d','log_errors=0','-S','127.0.0.1:'+httpPort,'-t',path.join(app,'dist'),path.join(app,'server/router.php')],
    {cwd:app,env,stdio:'ignore',windowsHide:true});
  let initial;
  for(let i=0;i<80;i++){
    try{initial=await visit('owner','/admin/login');break;}catch{await delay(100);}
  }
  assert.equal(initial?.status,200);
  assert.match(initial.setCookie,/HttpOnly/i);
  assert.match(initial.setCookie,/SameSite=Strict/i);
  assert.match(initial.setCookie,/path=\/admin/i);
  assert.equal((await visit('guest','/admin')).location,'/admin/login');
  await visit('guest','/admin/login');
  assert.equal((await visit('guest','/admin/staff/create',{})).status,401);
  const before=accounts.get('owner').cookie;
  const wrong=await login('owner',ownerEmail,secret());
  const unknown=await login('other','absent@example.invalid',secret());
  assert.equal(wrong.status,401);assert.equal(unknown.status,401);
  assert.ok([wrong,unknown].every(r=>r.html.includes('Sign-in unsuccessful.')));
  assert.equal((await login('owner',ownerEmail,ownerPassword)).location,'/admin');
  assert.ok(before!==accounts.get('owner').cookie,'Session ID rotates at login');
  await visit('owner','/admin/staff');
  const create=(who,name,email,role,password,more={})=>visit(who,'/admin/staff/create',{name,email,role,password,...more});
  assert.equal((await create('owner','Test Manager',managerEmail,'manager',managementPassword,{csrf:''})).status,403);
  assert.equal((await create('owner','Test Manager',managerEmail,'manager',managementPassword)).status,303);
  assert.equal((await create('owner','Test Reception',receptionEmail,'reception',receptionPassword)).status,303);
  const ownerId=sql("SELECT id FROM staff_users WHERE role='owner'");
  const managerId=sql("SELECT id FROM staff_users WHERE role='manager'");
  const receptionId=sql("SELECT id FROM staff_users WHERE role='reception'");
  for(const [route,input] of [['role',{role:'reception'}],['deactivate',{}]]) {
    assert.equal((await visit('owner','/admin/staff/'+route,{id:ownerId,...input})).status,422);
  }
  for(const [who,email,password] of [['manager',managerEmail,managementPassword],['reception',receptionEmail,receptionPassword]]) {
    assert.equal((await login(who,email,password)).status,303);
    const home=await visit(who,'/admin');
    assert.equal(home.status,200);
    assert.equal(home.html.includes('>Reports<'),who==='manager');
    assert.equal((await visit(who,'/admin/staff')).status,403);
    assert.equal((await visit(who,'/admin/staff/role',{id:ownerId,role:'manager'})).status,403);
  }
  assert.equal((await visit('owner','/admin/staff/role',{id:managerId,role:'reception'})).status,303);
  assert.ok(!(await visit('manager','/admin')).html.includes('>Reports<'));
  assert.equal((await login('second',managerEmail,managementPassword)).status,303);
  const next=secret();
  assert.equal((await visit('manager','/admin/password',{current:secret(),password:next})).status,422);
  assert.equal((await visit('manager','/admin/password',{current:managementPassword,password:next})).status,303);
  assert.equal((await visit('second','/admin')).location,'/admin/login');
  assert.equal((await login('manager',managerEmail,managementPassword)).status,401);
  assert.equal((await login('manager',managerEmail,next)).status,303);
  await visit('manager','/admin');
  assert.equal((await visit('manager','/admin/logout',{})).location,'/admin/login');
  assert.equal((await visit('manager','/admin')).location,'/admin/login');
  assert.equal((await visit('owner','/admin/staff/deactivate',{id:receptionId})).status,303);
  assert.equal((await visit('reception','/admin')).location,'/admin/login');
  assert.equal((await login('reception',receptionEmail,receptionPassword)).status,401);
  for(let i=0;i<8;i++) await login('attempt',managerEmail,secret());
  assert.equal((await login('attempt',managerEmail,next)).status,401,'Rate limit also applies to correct credentials');
  const events=sql('SELECT event_type FROM audit_events ORDER BY id').split(/\s+/);
  assert.deepEqual(events,['staff.first_owner','staff.created','staff.created','staff.role_changed','staff.password_changed','staff.deactivated']);
  assert.equal(sql("SELECT COUNT(*) FROM audit_events WHERE staff_user_id IS NULL OR created_at IS NULL OR entity_reference NOT REGEXP '^[0-9]+$'"),'0');
  await config(1);await delay(2100);
  assert.equal((await visit('owner','/admin')).location,'/admin/login');
  await config(1800);
  console.log('PASS: first owner, login, CSRF, access matrix, active sessions, role changes, last owner, password changes, logout, idle expiry, throttling and audit.');

  if(process.env.TITAN_PLAYWRIGHT_CORE) {
    const { chromium }=createRequire(import.meta.url)(process.env.TITAN_PLAYWRIGHT_CORE);
    const browser=await chromium.launch({channel:'chrome',headless:true});
    try {
      const page=await browser.newPage({viewport:{width:390,height:844}});
      await page.goto('http://127.0.0.1:'+httpPort+'/admin');
      await page.getByLabel('Email address').fill(ownerEmail);
      await page.getByLabel('Password',{exact:true}).fill(ownerPassword);
      await page.getByRole('button',{name:'Sign in'}).click();
      await page.getByRole('heading',{name:'Staff workspace'}).waitFor();
      await page.getByRole('link',{name:'Manage staff'}).click();
      await page.getByRole('heading',{name:'Staff directory'}).waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.getByRole('button',{name:'Sign out'}).click();
      await page.getByRole('heading',{name:'Staff sign in'}).waitFor();
      console.log('PASS: Chrome mobile login, protected workspace, staff directory, layout and logout.');
    } finally { await browser.close(); }
  }
} finally {
  if(server && server.exitCode===null) { const closed=once(server,'close');server.kill();await closed; }
  if(database && database.exitCode===null) {
    const closed=once(database,'close');
    const stop=spawnSync(path.join(bin,'mysqladmin.exe'),[...client.filter(v=>v!=='--batch'&&v!=='--skip-column-names'),'shutdown'],
      {env:{...env,MYSQL_PWD:setupPassword},stdio:'ignore',windowsHide:true});
    if(stop.status!==0) database.kill();
    await closed;
  }
  const actual=await realpath(temp);
  assert.equal(path.dirname(actual).toLowerCase(),(await realpath(tmpdir())).toLowerCase());
  assert.match(path.basename(actual),/^titan-staff-[A-Za-z0-9_-]+$/);
  await rm(actual,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}
