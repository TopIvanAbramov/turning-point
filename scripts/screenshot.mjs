import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const url = process.argv[2] ?? 'http://127.0.0.1:5173/';
const outDir = path.resolve('screenshots');
fs.mkdirSync(outDir, { recursive: true });

const chromePath =
  process.env.CHROME_PATH ??
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const browser = await puppeteer.launch({
  executablePath: chromePath,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu-sandbox', '--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist'],
});

const shots = [
  { name: 'desktop', width: 1440, height: 900, url },
  { name: 'laptop', width: 1280, height: 800, url },
  { name: 'wide', width: 1920, height: 1080, url },
  { name: 'tablet', width: 820, height: 1180, url },
  { name: 'mobile', width: 390, height: 844, url, fullPage: false },
];

for (const shot of shots) {
  const page = await browser.newPage();
  await page.setViewport({ width: shot.width, height: shot.height, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') errors.push(`${msg.type()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  await page.goto(shot.url, { waitUntil: 'networkidle0', timeout: 30000 }).catch((err) => errors.push(`goto: ${err.message}`));
  await page.waitForSelector('.globe-host canvas', { timeout: 15000 }).catch(() => errors.push('globe canvas not found'));
  await new Promise((r) => setTimeout(r, 1800));
  const dims = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollHeight: document.documentElement.scrollHeight,
    clientHeight: document.documentElement.clientHeight,
    title: document.title,
    year: document.querySelector('.panel__year')?.textContent,
    events: document.querySelectorAll('.event-item').length,
  }));
  await page.screenshot({ path: path.join(outDir, `${shot.name}.png`), fullPage: Boolean(shot.fullPage) });
  console.log(shot.name, JSON.stringify(dims), errors.length ? `\n  ${errors.slice(0, 8).join('\n  ')}` : '');
  await page.close();
}

await browser.close();
