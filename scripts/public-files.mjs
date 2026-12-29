import { realpath, stat } from 'node:fs/promises';
import path from 'node:path';

// Keep the same public URL rules as server/src/PublicFiles.php.
export async function resolvePublicFile(root, requestUri) {
  const rawPath = requestUri.split('?')[0];
  let pathname;
  try {
    pathname = decodeURIComponent(rawPath);
  } catch {
    return null;
  }
  if (!/^\/[A-Za-z0-9_./-]*$/.test(pathname)) return null;
  const segments = pathname.slice(1).split('/');
  if (pathname !== '/' && segments.some(segment =>
    !segment || segment.startsWith('.') || segment.endsWith('.') ||
    /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(segment)
  )) return null;

  if (pathname === '/') pathname = '/index.html';
  const page = /^\/(index|membership|about|contact)\.html$/.test(pathname);
  const asset = /^\/assets\/.+\.(svg|webp|png|jpg|jpeg|ico|woff2|txt)$/.test(pathname);
  const script = /^\/js\/[a-zA-Z0-9_-]+\.js$/.test(pathname) || pathname === '/js/demo-catalog.json';
  if (!page && !asset && !script && pathname !== '/css/styles.css' &&
      pathname !== '/LICENSE-LUCIDE.txt') return null;

  try {
    const canonicalRoot = await realpath(root);
    const file = await realpath(path.join(canonicalRoot, pathname.slice(1)));
    if (path.extname(file) !== path.extname(pathname)) return null;
    const relative = path.relative(canonicalRoot, file);
    if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relative) || !(await stat(file)).isFile()) return null;
    return file;
  } catch {
    return null;
  }
}
