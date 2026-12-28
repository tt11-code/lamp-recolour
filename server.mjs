// Run with: node server.mjs. Only this computer can reach it.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const pages = { '/': 'index.html', '/camera-test.html': 'camera-test.html', '/sample/room.json': 'sample/room.json' };
for (const name of ['off', 'lamp1', 'lamp2', 'lamp3']) pages[`/sample/${name}.jpg`] = `sample/${name}.jpg`;
const types = { html: 'text/html; charset=utf-8', json: 'application/json', jpg: 'image/jpeg' };
createServer(async (req, res) => {
  const file = pages[req.url.split('?')[0]];
  try {
    if (!file) throw new Error('Not a page');
    const body = await readFile(new URL(file, import.meta.url));
    res.writeHead(200, { 'Content-Type': types[file.split('.').pop()], 'Cache-Control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(8765, '127.0.0.1', () => console.log('Open http://localhost:8765/ in Chrome'));
