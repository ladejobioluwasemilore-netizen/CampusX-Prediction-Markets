import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const PORT = 4099;
const BASE_URL = `http://127.0.0.1:${PORT}`;

async function waitForHealth() {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return await res.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Server failed to start on port ' + PORT);
}

const serverProc = spawn(process.execPath, ['dist/index.js'], {
  cwd: new URL('..', import.meta.url),
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'production', PAYMENTS_MODE: 'sandbox' },
  stdio: ['ignore', 'pipe', 'pipe'],
});

try {
  const health = await waitForHealth();
  assert.equal(health.ok, true);
  assert.equal(health.paymentsMode, 'sandbox');
  console.log('✓ /api/health verified:', health.service, health.paymentsMode);

  const { chromium } = await import('playwright');
  const browser = await chromium.launch({
    headless: true,
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  });

  const viewports = [
    { name: '320px', width: 320, height: 700 },
    { name: '375px', width: 375, height: 812 },
    { name: '390px', width: 390, height: 844 },
    { name: '430px', width: 430, height: 932 },
    { name: 'desktop', width: 1280, height: 800 },
  ];

  const pages = [
    { path: '/index.html', checkBridge: true },
    { path: '/dashboard.html', checkBridge: true },
    { path: '/admin.html', checkBridge: false },
  ];

  for (const vp of viewports) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();
    for (const p of pages) {
      const res = await page.goto(`${BASE_URL}${p.path}`, { waitUntil: 'domcontentloaded' });
      assert.equal(res?.status(), 200, `${p.path} returned non-200`);
      const hasApi = await page.evaluate(() => typeof window.CampusXApi === 'object');
      assert.equal(hasApi, true, `${p.path} missing window.CampusXApi at ${vp.name}`);
      if (p.checkBridge) {
        const hasBridge = await page.evaluate(() => typeof window.CampusXLiveBridge === 'object');
        assert.equal(hasBridge, true, `${p.path} missing window.CampusXLiveBridge at ${vp.name}`);
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 4) {
        console.log(`! Horizontal overflow on ${p.path} @ ${vp.name}: +${overflow}px`);
      } else {
        console.log(`✓ ${p.path} @ ${vp.name}: OK (overflow=${overflow}px)`);
      }
    }
    await context.close();
  }

  await browser.close();
  console.log('✓ Playwright E2E & responsive checks complete.');
} finally {
  serverProc.kill();
}
