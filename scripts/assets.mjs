import { mkdir, writeFile, readFile } from 'node:fs/promises';
import sharp from 'sharp';
const images = {
  'weights': '1517836357463-d25dfeac3438',
  'strength': '1534438327276-14e5300c3a48',
  'functional': '1518611012118-696072aa579a',
  'conditioning': '1538805060514-97d9cc17730c',
  'gym-floor': '1534258936925-c58bed479fcb',
  'dumbbells': '1583454110551-21f2fa2afe61',
  'cardio': '1571902943202-507ec2618e8f',
  'community': '1540497077202-7c8a3999166f',
  'coaching': '1571019613454-1cb2f99b2d8b',
  'training': '1571019614242-c5c5dee9f50b'
};
await mkdir('static/assets/images', { recursive: true });
for (const [name,id] of Object.entries(images)) {
  const response = await fetch(`https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=85`);
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  for (const width of [640,1280]) await sharp(buffer).resize({width,withoutEnlargement:true}).webp({quality:82}).toFile(`static/assets/images/${name}-${width}.webp`);
  console.log(`Saved ${name}`);
}
const hero=await readFile('assets/images/originals/hero.png');
for(const width of [640,1280,1920]) await sharp(hero).resize({width}).webp({quality:85}).toFile(`static/assets/images/hero-${width}.webp`);
for(const [family,file,weight] of [['Barlow+Condensed','barlow-condensed','700'],['Manrope','manrope','400..800']]) {
  const css=await (await fetch(`https://fonts.googleapis.com/css2?family=${family}:wght@${weight}&display=swap`,{headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'}})).text();
  const urls=[...css.matchAll(/url\((https:[^)]+)\)/g)];
  if(!urls.length) throw new Error('Font missing');
  const font=await fetch(urls.at(-1)[1]);
  await writeFile(`static/assets/fonts/${file}.woff2`,Buffer.from(await font.arrayBuffer()));
}
await writeFile('docs/image-sources.json',JSON.stringify(images,null,2));
