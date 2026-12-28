// Run with: node server.mjs. Only this computer can reach it.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
const pages = { '/': 'index.html', '/camera-test.html': 'camera-test.html' };
createServer((req, res) => {
  const file = pages[req.url.split('?')[0]];
  if (!file) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(readFileSync(new URL(file, import.meta.url)));
}).listen(8765, '127.0.0.1', () => console.log('Open http://localhost:8765/ in Chrome'));
