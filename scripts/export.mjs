import { mkdir, cp, writeFile } from 'node:fs/promises';
await mkdir('dist',{recursive:true});
for (const name of ['assets', 'css', 'js', 'LICENSE-LUCIDE.txt']) {
  await cp(`static/${name}`, `dist/${name}`, {
    recursive: true,
    filter: source => !source.endsWith('input.css'),
  });
}
await writeFile('dist/.nojekyll','');
console.log('Static production files ready in dist/.');
