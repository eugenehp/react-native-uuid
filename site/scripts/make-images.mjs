// Render static/apple-touch-icon.png (180x180) and static/og.png (1200x630,
// the social card) from HTML with headless Chrome over the DevTools protocol.
// The PNGs are committed; re-run after changing the icon or the card text:
//   node scripts/make-images.mjs        (CHROME=/path/to/chrome to override)
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const STATIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'static');
const CHROME =
	process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// The icon: the five groups of a UUID (8-4-4-4-12 hex digits) as bars
const bars = `<g fill="#ffffff">
  <rect x="10" y="15" width="28" height="8" rx="4"/><rect x="41" y="15" width="13" height="8" rx="4"/>
  <rect x="10" y="28" width="14" height="8" rx="4"/><rect x="27" y="28" width="14" height="8" rx="4"/>
  <rect x="10" y="41" width="44" height="8" rx="4"/></g>`;

// Apple touch icon: full square, iOS rounds the corners itself
const icon = `<!doctype html><html><body style="margin:0">
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="180" height="180" style="display:block">
<rect width="64" height="64" fill="#6d28d9"/>${bars}</svg></body></html>`;

const card = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin:0; width:1200px; height:630px; background:#111418; color:#e6e9ed;
         font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; }
  .card { box-sizing:border-box; height:630px; padding:64px 80px 60px;
          display:flex; flex-direction:column; justify-content:space-between;
          border-top:10px solid #6d28d9; }
  .head { display:flex; align-items:center; gap:32px; }
  h1 { font-size:76px; margin:0; letter-spacing:-1px; }
  p { font-size:36px; margin:28px 0 0; color:#c3c8cf; line-height:1.3; max-width:980px; }
  ul { list-style:none; padding:0; margin:0; display:grid; gap:14px; font-size:30px; }
  li::before { content:''; display:inline-block; width:12px; height:12px; border-radius:3px;
               background:#a78bfa; margin-right:14px; vertical-align:middle; }
  .url { font-size:26px; color:#9aa4af; font-family: ui-monospace, Menlo, monospace; }
</style></head><body><div class="card">
  <div>
    <div class="head">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="112" height="112">
        <rect width="64" height="64" rx="14" fill="#6d28d9"/>${bars}</svg>
      <h1>react-native-uuid</h1>
    </div>
    <p>RFC 9562 UUIDs for React Native, browsers, Node.js and Rust</p>
  </div>
  <ul><li>Same output in JS and Rust</li><li>15–45× faster with Rust on React Native</li><li>no_std crate</li></ul>
  <div class="url">eugenehp.github.io/react-native-uuid</div>
</div></body></html>`;

const profile = mkdtempSync(join(tmpdir(), 'rnuuid-images-'));
const port = 9400 + Math.floor(Math.random() * 400);
const chrome = spawn(CHROME, [
	'--headless=new',
	`--remote-debugging-port=${port}`,
	'--no-first-run',
	'--hide-scrollbars',
	`--user-data-dir=${profile}`,
	'about:blank'
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
	let target;
	for (let i = 0; i < 50 && !target; i++) {
		await sleep(200);
		try {
			const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
			target = list.find((t) => t.type === 'page');
		} catch {}
	}
	if (!target) throw new Error('Chrome did not start');

	const ws = new WebSocket(target.webSocketDebuggerUrl);
	await new Promise((r) => ws.addEventListener('open', r));
	let id = 0;
	const pending = new Map();
	ws.addEventListener('message', (e) => {
		const m = JSON.parse(e.data);
		pending.get(m.id)?.(m);
		pending.delete(m.id);
	});
	const send = (method, params = {}) =>
		new Promise((resolve, reject) => {
			const i = ++id;
			pending.set(i, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
			ws.send(JSON.stringify({ id: i, method, params }));
		});

	const shot = async (html, width, height, file) => {
		await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
		await send('Page.navigate', { url: `data:text/html;base64,${Buffer.from(html).toString('base64')}` });
		await sleep(800);
		const { data } = await send('Page.captureScreenshot', {
			format: 'png',
			clip: { x: 0, y: 0, width, height, scale: 1 }
		});
		writeFileSync(join(STATIC, file), Buffer.from(data, 'base64'));
		console.log(`wrote static/${file} (${width}x${height})`);
	};

	await send('Page.enable');
	await shot(icon, 180, 180, 'apple-touch-icon.png');
	await shot(card, 1200, 630, 'og.png');
	ws.close();
} finally {
	chrome.kill();
	await sleep(300);
	rmSync(profile, { recursive: true, force: true });
}
process.exit(0);
