#!/usr/bin/env node
// Screenshot helper for chart-design. No dependencies: it drives a local
// Chrome or Edge over the DevTools protocol and writes a full-page PNG.
//
//   node tools/shoot.mjs <file-or-url> <out.png> [--width 1000] [--height 800]
//
// On Windows it looks for Chrome, then Edge. Elsewhere: chrome, chromium,
// chromium-browser, or whatever CHROME_PATH points at.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CANDIDATES = {
  win32: [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  ],
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ],
  linux: ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'],
};

export function findBrowser() {
  const fromEnv = process.env.CHROME_PATH;
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  for (const p of CANDIDATES[process.platform] ?? []) {
    if (existsSync(p)) return p;
  }
  throw new Error('No Chrome or Edge found. Set CHROME_PATH to your browser binary.');
}

function launch() {
  const browser = findBrowser();
  const profile = mkdtempSync(join(tmpdir(), 'chart-design-shots-'));
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--hide-scrollbars',
    '--allow-file-access-from-files',
    '--force-color-profile=srgb',
    '--font-render-hinting=none',
    'about:blank',
  ];
  const child = spawn(browser, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  const wsUrl = new Promise((res, rej) => {
    let buf = '';
    const onData = (chunk) => {
      buf += chunk.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) res(m[1]);
    };
    child.stderr.on('data', onData);
    child.stdout.on('data', onData);
    child.on('exit', (code) => rej(new Error(`browser exited early (${code})`)));
    setTimeout(() => rej(new Error('timed out waiting for the browser')), 20000);
  });

  return {
    browser,
    wsUrl,
    async close() {
      child.kill();
      await new Promise((r) => setTimeout(r, 250));
      try {
        rmSync(profile, { recursive: true, force: true });
      } catch {
        // Chrome on Windows sometimes holds a lock for a beat. Not worth retrying.
      }
    },
  };
}

function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let nextId = 0;
  const pending = new Map();
  const handlers = new Map();

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve: ok, reject: bad } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) bad(new Error(msg.error.message));
      else ok(msg.result);
    } else if (msg.method) {
      for (const fn of handlers.get(msg.method) ?? []) fn(msg.params);
    }
  });

  const opened = new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', () => rej(new Error('devtools socket failed')), { once: true });
  });

  return {
    opened,
    send(method, params = {}) {
      return new Promise((ok, bad) => {
        const id = ++nextId;
        pending.set(id, { resolve: ok, reject: bad });
        ws.send(JSON.stringify({ id, method, params }));
      });
    },
    on(method, fn) {
      if (!handlers.has(method)) handlers.set(method, new Set());
      handlers.get(method).add(fn);
      return () => handlers.get(method).delete(fn);
    },
    close() {
      ws.close();
    },
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function shoot(input, out, opts = {}) {
  const width = opts.width ?? 1000;
  const minHeight = opts.height ?? 700;
  const url = /^(https?|file):/.test(input) ? input : pathToFileURL(resolve(input)).href;
  const launchResult = launch();
  const bws = await launchResult.wsUrl;
  const port = new URL(bws).port;
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = tabs.find((t) => t.type === 'page');
  if (!page) throw new Error('browser opened without a page');
  const cdp = connect(page.webSocketDebuggerUrl);
  await cdp.opened;

  const problems = [];
  cdp.on('Runtime.exceptionThrown', (p) => {
    const d = p.exceptionDetails;
    problems.push(`JS error: ${d.exception?.description ?? d.text}`);
  });
  cdp.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error' || p.type === 'warning') {
      problems.push(`console.${p.type}: ${p.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
    }
  });
  cdp.on('Log.entryAdded', (p) => {
    if (p.entry.level === 'error') problems.push(`log: ${p.entry.text}`);
  });

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height: minHeight,
    deviceScaleFactor: opts.scale ?? 1,
    mobile: false,
  });

  const loaded = new Promise((res) => cdp.on('Page.loadEventFired', res));
  const nav = await cdp.send('Page.navigate', { url });
  if (nav.errorText) throw new Error(`navigation failed: ${nav.errorText}`);
  await Promise.race([loaded, sleep(8000)]);
  await sleep(opts.settle ?? 250);

  const metrics = await cdp.send('Runtime.evaluate', {
    returnByValue: true,
    expression: `(() => {
      const d = document.documentElement;
      const b = document.body;
      return {
        w: Math.max(d.scrollWidth, b ? b.scrollWidth : 0),
        h: Math.max(d.scrollHeight, b ? b.scrollHeight : 0),
      };
    })()`,
  });
  const pageW = Math.max(width, metrics.result.value.w);
  const pageH = Math.max(minHeight, metrics.result.value.h);
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: pageW,
    height: pageH,
    deviceScaleFactor: opts.scale ?? 1,
    mobile: false,
  });
  await sleep(120);

  const shot = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: pageW, height: pageH, scale: 1 },
  });
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(resolve(out), Buffer.from(shot.data, 'base64'));

  cdp.close();
  await launchResult.close();
  return { out: resolve(out), width: pageW, height: pageH, problems };
}

// A tiny CLI around shoot(). Accepts one or more pairs:
//   node tools/shoot.mjs <in> <out> [--width 1000] [--height 700]
//   node tools/shoot.mjs <in> <out> <in> <out> ...
const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isMain) {
  const argv = process.argv.slice(2);
  const opts = {};
  const pairs = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--width') opts.width = Number(argv[++i]);
    else if (argv[i] === '--height') opts.height = Number(argv[++i]);
    else if (argv[i] === '--scale') opts.scale = Number(argv[++i]);
    else if (pairs.length && !pairs[pairs.length - 1][1] && !argv[i].startsWith('--')) pairs[pairs.length - 1][1] = argv[i];
    else pairs.push([argv[i], null]);
  }
  if (!pairs.length) {
    console.error('usage: node tools/shoot.mjs <file-or-url> <out.png> [--width 1000] [--height 700]');
    process.exit(2);
  }
  let failed = false;
  for (const [input, out] of pairs) {
    if (!out) {
      console.error(`missing output path for ${input}`);
      process.exit(2);
    }
    try {
      const r = await shoot(input, out, opts);
      console.log(`${input} -> ${out}  (${r.width}x${r.height})`);
      for (const p of r.problems) {
        failed = true;
        console.error(`  ! ${p}`);
      }
    } catch (err) {
      failed = true;
      console.error(`${input}: ${err.message}`);
    }
  }
  process.exit(failed ? 1 : 0);
}
