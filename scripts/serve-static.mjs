import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = join(process.cwd(), 'out');
const port = Number(process.env.PORT || 4173);

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function mapPath(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0]);
  if (clean === '/editor' || clean === '/editor/') return '/editor.html';
  if (clean === '/community' || clean === '/community/') return '/community.html';
  if (clean === '/profile' || clean === '/profile/') return '/profile.html';
  if (clean === '/hour' || clean === '/hour/') return '/hour.html';
  if (clean === '/terms' || clean === '/terms/') return '/terms.html';
  if (clean === '/privacy' || clean === '/privacy/') return '/privacy.html';
  if (clean === '/responsible-drinking' || clean === '/responsible-drinking/') return '/responsible-drinking.html';
  if (clean === '/rules' || clean === '/rules/') return '/rules.html';
  if (clean === '/power-hours' || clean === '/power-hours/') return '/power-hours.html';
  if (clean.startsWith('/power-hours/')) {
    const slug = clean.replace(/\/$/, '').slice('/power-hours/'.length);
    if (slug && !slug.includes('/')) return `/power-hours/${slug}.html`;
  }
  if (clean === '/robots.txt') return '/robots.txt';
  if (clean === '/sitemap.xml') return '/sitemap.xml';
  if (clean === '/' || clean === '') return '/index.html';
  return clean;
}

const server = createServer(async (req, res) => {
  try {
    const mapped = mapPath(req.url || '/');
    const filePath = normalize(join(root, mapped));
    if (!filePath.startsWith(root)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error('not a file');
    const body = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': types[extname(filePath)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    try {
      const body = await readFile(join(root, 'index.html'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  }
});

server.listen(port, () => {
  console.log(`Serving out/ on http://127.0.0.1:${port}`);
});
