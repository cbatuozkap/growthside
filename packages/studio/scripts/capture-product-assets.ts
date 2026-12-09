/**
 * Captures real, high-resolution (2x Retina) product screenshots directly from
 * live https://www.ykside.com.tr/ and https://www.ykside.com.tr/odak using local Chrome + CDP.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATHS = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
];

const chromeBin = CHROME_PATHS.find((p) => fs.existsSync(p));
if (!chromeBin) {
  throw new Error('Chrome/Edge binary not found for product screenshot capture.');
}

const OUT_DIR = path.resolve(process.cwd(), 'public', 'product');
fs.mkdirSync(OUT_DIR, { recursive: true });

const PORT = 9231;
const userDataDir = path.resolve(process.cwd(), `.tmp-chrome-capture-${Date.now()}`);

const chrome = spawn(
  chromeBin,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--window-size=1440,920',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

class CDPClient {
  private ws: WebSocket;
  private id = 0;
  private pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.onmessage = (ev) => {
      const msg = JSON.parse(String(ev.data)) as {
        id?: number;
        result?: unknown;
        error?: { message: string };
      };
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id)!;
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
      }
    };
  }

  static async connect(wsUrl: string): Promise<CDPClient> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      ws.onopen = () => resolve(new CDPClient(ws));
      ws.onerror = () => reject(new Error('WebSocket connection failed'));
    });
  }

  send<T = unknown>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval<T = unknown>(expression: string): Promise<T> {
    const res = await this.send<{ result?: { value?: T } }>('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    return res.result?.value as T;
  }

  async screenshotClip(
    fileName: string,
    clip?: { x: number; y: number; width: number; height: number },
    beyondViewport = false,
  ) {
    const params: Record<string, unknown> = {
      format: 'png',
      fromSurface: true,
      captureBeyondViewport: beyondViewport,
    };
    if (clip) {
      params.clip = { ...clip, scale: 1.5 };
    }
    const res = await this.send<{ data: string }>('Page.captureScreenshot', params);
    const outPath = path.join(OUT_DIR, fileName);
    fs.writeFileSync(outPath, Buffer.from(res.data, 'base64'));
    console.log(`[OK] ${fileName} (${(fs.statSync(outPath).size / 1024).toFixed(0)} KB)`);
  }

  close() {
    this.ws.close();
  }
}

async function waitForDevTools(): Promise<string> {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = (await res.json()) as Array<{ type: string; webSocketDebuggerUrl?: string }>;
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      // retry
    }
    await sleep(250);
  }
  throw new Error('Timed out waiting for Chrome DevTools.');
}

async function run() {
  const wsUrl = await waitForDevTools();
  const cdp = await CDPClient.connect(wsUrl);

  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 920,
      deviceScaleFactor: 2,
      mobile: false,
    });

    // 1) Landing page: https://www.ykside.com.tr/
    await cdp.send('Page.navigate', { url: 'https://www.ykside.com.tr/' });
    await sleep(4000);

    // Hide sticky nav so cropped product cards are super clean
    await cdp.eval(`(() => { const nav = document.querySelector('header, nav'); if (nav) nav.style.visibility = 'hidden'; })()`);
    await sleep(300);

    const captureSection = async (selector: string, fileName: string, pad = 20) => {
      const ok = await cdp.eval<boolean>(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return false;
        el.scrollIntoView({ behavior: 'instant', block: 'center' });
        return true;
      })()`);
      if (!ok) {
        console.log(`[SKIP] Missing: ${selector}`);
        return;
      }
      await sleep(1100);
      // CDP clip coordinates are relative to the layout viewport (page coords when captureBeyondViewport=true)
      const rect = await cdp.eval<{ x: number; y: number; width: number; height: number }>(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        const r = el.getBoundingClientRect();
        const x = Math.max(0, Math.round(r.left + window.scrollX - ${pad}));
        const y = Math.max(0, Math.round(r.top + window.scrollY - ${pad}));
        const width = Math.min(1440, Math.round(r.width + ${pad * 2}));
        const height = Math.min(820, Math.round(r.height + ${pad * 2}));
        return { x, y, width, height };
      })()`);
      if (rect && rect.width > 120 && rect.height > 120) {
        await cdp.screenshotClip(fileName, rect, true);
      }
    };

    // Hero side panel (#ust)
    await captureSection('#ust', 'real-hero.png', 0);
    // Chrome Side Panel (#genel)
    await captureSection('#genel', 'real-sidepanel.png', 12);
    // Kapsül stacked cards + ruled notebook (#kapsul)
    await captureSection('#kapsul', 'real-kapsul.png', 12);
    // Yeni Sekme simulator with ← dene (#sekme)
    await captureSection('#sekme', 'real-newtab.png', 12);
    // 3-Stage İlerleme Haritası (#ilerleme)
    await captureSection('#ilerleme', 'real-progress.png', 12);
    // Yakında / Eklendi Bento Grid (#yakinda: Mantar Pano, Deneme Arşivi, Zincir)
    await captureSection('#yakinda', 'real-features-grid.png', 12);

    // 2) Live /odak page + enter 7/24 guest room
    await cdp.send('Page.navigate', { url: 'https://www.ykside.com.tr/odak' });
    await sleep(3500);

    // Click "Masaya katıl" tab, fill name, click "YKSide 7/24 · 1"
    await cdp.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => /Masaya katıl/i.test(b.textContent || ''));
      if (btn) btn.click();
    })()`);
    await sleep(500);

    await cdp.eval(`(() => {
      const inputs = [...document.querySelectorAll('input')].filter(i => i.offsetParent !== null);
      const nameInput = inputs[0];
      if (nameInput) {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(nameInput, 'YKS');
        nameInput.dispatchEvent(new Event('input', { bubbles: true }));
        nameInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
    })()`);
    await sleep(400);

    await cdp.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => /YKSide 7\/24/i.test(b.textContent || ''));
      if (btn) btn.click();
    })()`);
    await sleep(5000);

    const inRoom = await cdp.eval<boolean>(`location.pathname.includes('/odak/')`);
    if (inRoom) {
      await cdp.screenshotClip('real-odak-room.png', { x: 0, y: 0, width: 1440, height: 920 });

      // Zen Mode
      await cdp.eval(`(() => {
        const b = [...document.querySelectorAll('button')].find(x => /Zen Modu/i.test((x.title || '') + ' ' + (x.getAttribute('aria-label') || '') + ' ' + (x.textContent || '')));
        if (b) b.click();
      })()`);
      await sleep(800);
      await cdp.screenshotClip('real-odak-zen.png', { x: 0, y: 56, width: 1440, height: 864 });

      // Exit Zen Mode
      await cdp.eval(`(() => {
        const b = [...document.querySelectorAll('button')].find(x => /Normal Görünüm/i.test((x.title || '') + ' ' + (x.getAttribute('aria-label') || '') + ' ' + (x.textContent || '')));
        if (b) b.click();
      })()`);
      await sleep(600);

      // Geometry Whiteboard
      await cdp.eval(`(() => {
        const b = [...document.querySelectorAll('button')].find(x => /Soru Tahtas/i.test(x.textContent || ''));
        if (b) b.click();
      })()`);
      await sleep(900);
      await cdp.screenshotClip('real-whiteboard.png', { x: 0, y: 56, width: 1080, height: 840 });

      // Music / 40Hz Gamma modal
      await cdp.eval(`(() => {
        const b = [...document.querySelectorAll('button')].find(x => /İstasyon/i.test(x.textContent || ''));
        if (b) b.click();
      })()`);
      await sleep(700);
      await cdp.screenshotClip('real-odak-music.png', { x: 340, y: 120, width: 760, height: 680 });
    } else {
      console.log('[WARN] Still on /odak lobby');
    }
  } finally {
    cdp.close();
  }
}

run()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    chrome.kill();
    await sleep(600);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore locked temp files on Windows
    }
  });
