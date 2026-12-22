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
const gradient = `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#5b21b6"/></linearGradient></defs>`;
const bars = `<g fill="#ffffff">
  <rect x="10" y="15" width="28" height="8" rx="4"/><rect x="41" y="15" width="13" height="8" rx="4"/>
  <rect x="10" y="28" width="14" height="8" rx="4"/><rect x="27" y="28" width="14" height="8" rx="4"/>
  <rect x="10" y="41" width="44" height="8" rx="4"/></g>`;
const svgIcon = (size, radius = 14) =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" style="display:block">${gradient}<rect width="64" height="64" rx="${radius}" fill="url(#bg)"/>${bars}</svg>`;

// Apple touch icon: full square, iOS rounds the corners itself
const icon = `<!doctype html><html><body style="margin:0">${svgIcon(180, 0)}</body></html>`;

// Social card (website og:image and the GitHub repository preview). A real
// v7 UUID with each group underlined, matching the icon's five bars.
const SAMPLE = '01a29d31-6bba-778a-adc5-4de3b419cd66';
const card = (width, height, footer) => `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin:0; width:${width}px; height:${height}px; color:#e6e9ed;
         font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
         background: radial-gradient(circle at 88% 8%, rgba(139,92,246,.38), transparent 48%),
                     radial-gradient(circle at 0% 100%, rgba(91,33,182,.25), transparent 40%), #0f1216; }
  .card { box-sizing:border-box; height:${height}px; padding:62px 80px 56px;
          display:flex; flex-direction:column; justify-content:space-between; }
  .head { display:flex; align-items:center; gap:30px; }
  h1 { font-size:78px; margin:0; letter-spacing:-1.5px; }
  p { font-size:34px; margin:22px 0 0; color:#c3c8cf; line-height:1.3; }
  .uuid { display:flex; gap:6px; font: 600 ${Math.floor(width / 28)}px ui-monospace, 'SF Mono', Menlo, monospace; color:#f3f0ff; }
  .uuid span { display:flex; flex-direction:column; gap:12px; }
  .uuid span::after { content:''; height:10px; border-radius:5px; background:#a78bfa; }
  .uuid em { font-style:normal; color:#6f6a86; }
  .foot { display:flex; justify-content:space-between; align-items:center; }
  .chips { display:flex; gap:12px; }
  .chips b { font-weight:500; font-size:24px; padding:8px 16px; border-radius:999px;
             background:rgba(255,255,255,.07); border:1px solid rgba(255,255,255,.14); }
  .url { font-size:24px; color:#9aa4af; font-family: ui-monospace, Menlo, monospace; }
</style></head><body><div class="card">
  <div>
    <div class="head">${svgIcon(112)}<h1>react-native-uuid</h1></div>
    <p>RFC 9562 UUIDs with one output across JavaScript and Rust</p>
  </div>
  <div class="uuid">${SAMPLE.split('-').map((g) => `<span>${g}</span>`).join('<em>-</em>')}</div>
  <div class="foot">
    <div class="chips"><b>React Native</b><b>Web</b><b>Node.js</b><b>Rust</b></div>
    <div class="url">${footer}</div>
  </div>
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
		console.log(`wrote ${join('site/static', file)} (${width}x${height})`);
	};

	await send('Page.enable');
	await shot(icon, 180, 180, 'apple-touch-icon.png');
	await shot(card(1200, 630, 'eugenehp.github.io/react-native-uuid'), 1200, 630, 'og.png');
	// GitHub repository social preview (Settings > Social preview; 1280x640)
	await shot(
		card(1280, 640, 'github.com/eugenehp/react-native-uuid'),
		1280,
		640,
		'../../.github/social-preview.png'
	);
	ws.close();
} finally {
	chrome.kill();
	await sleep(300);
	rmSync(profile, { recursive: true, force: true });
}
process.exit(0);
