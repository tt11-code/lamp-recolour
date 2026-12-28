// Run with: node check.mjs. Films a pretend room in hidden Chrome and checks the recoloured light.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const room = `
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
  const x = c.getContext('2d');
  window.room = { lamp: true, shift: 0, person: false };
  const s = v => 'rgb(' + v.map(v => Math.round(255 * (1.055 * v ** (1 / 2.4) - 0.055))) + ')';
  setInterval(() => {
    const lit = room.lamp ? 0.4 : 0;
    x.fillStyle = s([0.1 + lit, 0.1 + lit, 0.1 + lit]); x.fillRect(0, 0, 1280, 720);
    x.fillStyle = s([0.1, 0.1, 0.1]); x.fillRect(700 + room.shift, 200, 300, 300);
    x.fillStyle = s([0.05 + lit / 2, 0.02, 0.02]);
    for (let i = 0; i < 6; i++) x.fillRect(60 + i * 90 + room.shift, 100, 30, 500);
    if (room.person) { x.fillStyle = s([0.3, 0.2, 0.15]); x.fillRect(1050, 100, 200, 600); }
  }, 33);
  navigator.mediaDevices.getUserMedia = async () => c.captureStream(30);`;

const dir = mkdtempSync(tmpdir() + '/lamp-check-');
const html = readFileSync(new URL('index.html', import.meta.url));
const server = createServer((_, res) => res.setHeader('Content-Type', 'text/html').end(html)).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r));
const chrome = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--window-size=1000,900', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', 'about:blank']);
const until = async (what, test, ms = 15000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 50))) { const v = await test(); if (v) return v; }
  throw new Error('Timed out: ' + what);
};
try {
  const port = await until('Chrome start', () => { try { return readFileSync(dir + '/DevToolsActivePort', 'utf8').split('\n')[0]; } catch {} });
  async function open(setup) {
    const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise(r => { ws.onopen = r; });
    let id = 0; const waiting = {};
    ws.onmessage = m => { const d = JSON.parse(m.data); waiting[d.id]?.(d); };
    const cmd = (method, params) => new Promise(r => { waiting[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
    const run = async expression => {
      const { result } = await cmd('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
      return result.result.value;
    };
    await cmd('Page.enable');
    if (setup) await cmd('Page.addScriptToEvaluateOnNewDocument', { source: setup });
    await cmd('Page.navigate', { url: `http://localhost:${server.address().port}/` });
    const press = async label => {
      await until(label, () => run(`document.getElementById('next')?.textContent === '${label}' && !button.disabled`));
      await run('button.click()');
    };
    return { run, press, cmd, warning: () => run(`$('warning').textContent`) };
  }

  const checkRoom = async () => {
    const { run, press, cmd, warning } = await open(room);
    await press('Start camera');
    await press('The lamp is on');
    await until('lamp off prompt', () => run(`button.textContent === 'The lamp is off' && !button.disabled`));
    await run('room.lamp = false');
    await press('The lamp is off');
    await until('lamp on prompt', () => run(`button.textContent === 'The lamp is back on' && !button.disabled`));
    await run('room.lamp = true');
    await press('The lamp is back on');
    await until('live', () => run(`$('fps').textContent !== ''`));
    assert.match(await warning(), /kept adjusting/, 'warns when the camera cannot lock');

    const look = (colour, brightness) => run(`(() => {
      $('colour').value = '${colour}'; $('brightness').value = ${brightness}; draw();
      const t = document.createElement('canvas'); t.width = 1280; t.height = 720;
      const x = t.getContext('2d'); x.drawImage(view, 0, 0);
      return [[640, 50], [850, 350]].map(p => [...x.getImageData(...p, 1, 1).data].slice(0, 3).map(v => toLinear[v]));
    })()`);
    const near = (got, want, what) => got.forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 0.02, `${what}: got ${got}, expected ${want}`));
    let [wall, shadow] = await look('#ff0000', 1);
    near(wall, [0.5, 0.1, 0.1], 'wall lit red'); near(shadow, [0.1, 0.1, 0.1], 'shadow keeps room light');
    [wall, shadow] = await look('#0000ff', 2);
    near(wall, [0.1, 0.1, 0.9], 'wall lit bright blue'); near(shadow, [0.1, 0.1, 0.1], 'shadow under blue');
    [wall] = await look('#ffffff', 1);
    near(wall, [0.5, 0.5, 0.5], 'white leaves the picture alone');
    [wall] = await look('#ffffff', 0);
    near(wall, [0.1, 0.1, 0.1], 'zero brightness matches lamp off');

    await run(`$('colour').value = '#ff2000'; $('brightness').value = 1`);
    if (process.argv[2]) writeFileSync(process.argv[2], Buffer.from((await cmd('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
    await run(`$('before').click()`); assert.equal(await run('view.hidden'), true);
    await run(`$('before').click()`); assert.equal(await run('view.hidden'), false);

    await run('room.person = true');
    await new Promise(r => setTimeout(r, 5000));
    assert.doesNotMatch(await warning(), /camera moved/, 'a person walking in is fine');
    await run('room.person = false; room.shift = 8');
    await until('bump warning', async () => /camera moved/.test(await warning()));
    await run('room.shift = 0');
    await until('bump warning clears', async () => !/camera moved/.test(await warning()));
    await run('room.lamp = false');
    await until('lamp off warning', async () => /camera moved/.test(await warning()));
    await press('Redo setup');
    await until('setup restarts', () => run(`button.textContent === 'The lamp is on' && view.hidden`));
    console.log('Pass: colours, shadows, brightness, before/after, warnings, redo');
  };
  // Chrome's own pretend camera has no lamp, so setup must refuse it and hand the camera back.
  const checkNoLamp = async () => {
    const { run, press } = await open();
    for (const label of ['Start camera', 'The lamp is on', 'The lamp is off']) await press(label);
    await until('refusal', () => run(`button.textContent === 'Try again' && /too little difference/.test($('status').textContent) && track === null`));
    console.log('Pass: refuses when the lamp makes no difference');
  };
  // One after the other: Chrome slows video in tabs that are not in front.
  await checkRoom();
  await checkNoLamp();
} finally {
  const gone = new Promise(r => chrome.on('exit', r));
  chrome.kill(); server.close(); await gone;
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (e) { console.warn('Left behind', dir, e.code); }
}
process.exit(0);
