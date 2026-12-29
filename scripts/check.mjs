import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
const { settings, plans } = JSON.parse(await readFile('dist/js/demo-catalog.json', 'utf8'));
const pages=['index.html','membership.html','about.html','contact.html'];
let links=0;
for(const page of pages){
  const html=await readFile(path.join('dist', page),'utf8');
  assert.equal((html.match(/<h1\b/g)||[]).length,1,`${page}: one h1`);
  assert.match(html,/<main id="main">/);
  assert.match(html,/<meta name="description"/);
  assert.match(html, /data-site-mode="preview"/);
  assert.doesNotMatch(html, /\$(?:39|69|109|390|690|1090)\b|\/month · USD/);
  for (const plan of plans) {
    assert.ok(!html.includes(`plan=${plan.id}`) && !html.includes(`value="${plan.id}"`), 'Generated markup has no preloaded plan choices');
  }
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length,`${page}: unique ids`);
  for(const match of html.matchAll(/(?:href|src)="([^"]+)"/g)){
    const url=match[1];
    if(/^(https?:|mailto:|tel:|data:)/.test(url))continue;
    const [pathname,fragment]=url.split('#');
    const file=path.join('dist', pathname.split('?')[0]||page);
    await access(path.resolve(file));
    if(fragment){const target=await readFile(file,'utf8');assert.ok(target.includes(`id="${fragment}"`),`${page}: missing #${fragment}`);}
    links++;
  }
}
assert.deepEqual(plans.map(p => [p.id, p.monthlyMinor, p.annualMinor]), [
  ['foundation', 3900, 39000], ['performance', 6900, 69000], ['elite', 10900, 109000],
]);
assert.deepEqual(plans.filter(plan => plan.recommended).map(plan => plan.id), ['performance']);
assert.equal(settings.demo, true);
assert.equal(settings.currency, 'USD');
assert.doesNotMatch(await readFile('dist/js/contact.js', 'utf8'), /fetch\s*\(|formEndpoint/);
console.log(`PASS: ${pages.length} pages, ${links} local references, catalogue placeholders, demo fixture and submission guard.`);
