import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const base = process.argv[2] ?? 'http://127.0.0.1:5173/';
const outDir = path.resolve('screenshots');
fs.mkdirSync(outDir, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=metal'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});

const log = (step, value) => console.log(`${step}:`, JSON.stringify(value));

await page.goto(`${base}?year=1969`, { waitUntil: 'networkidle0' });
await page.waitForSelector('.globe-host canvas');
await new Promise((r) => setTimeout(r, 1600));

// 1. Open an event.
const titles = await page.$$eval('.event-row__title', (els) => els.map((el) => el.textContent));
log('events', titles);
const rowIndex = titles.findIndex((t) => /Apollo 11/.test(t));
const rows = await page.$$('.event-row');
await rows[rowIndex].click();
await new Promise((r) => setTimeout(r, 1500));
log('expanded', await page.evaluate(() => ({
  url: location.search,
  openTitle: document.querySelector('.event-item.is-open .event-row__title')?.textContent,
  details: document.querySelector('.event-details__text')?.textContent?.slice(0, 90),
  pin: document.querySelector('.globe-pin__title')?.textContent,
  label: document.querySelector('.globe-host')?.getAttribute('aria-label'),
})));
await page.screenshot({ path: path.join(outDir, 'desktop-selected.png') });

// 2. Filter chip.
await page.evaluate(() => {
  const chip = [...document.querySelectorAll('.filter-chip')].find((b) => b.textContent.includes('War'));
  chip.click();
});
await new Promise((r) => setTimeout(r, 700));
log('war filter', await page.evaluate(() => ({
  url: location.search,
  pressed: document.querySelector('.filter-chip[aria-pressed="true"]')?.textContent?.trim(),
  titles: [...document.querySelectorAll('.event-row__title')].map((el) => el.textContent),
  open: document.querySelectorAll('.event-item.is-open').length,
})));

// 3. Slider drag.
const slider = await page.$('.timeline__range');
const box = await slider.boundingBox();
await page.mouse.move(box.x + box.width * 0.62, box.y + box.height / 2);
await page.mouse.down();
await page.mouse.move(box.x + box.width * 0.86, box.y + box.height / 2, { steps: 12 });
await page.mouse.up();
await new Promise((r) => setTimeout(r, 900));
log('after drag', await page.evaluate(() => ({
  url: location.search,
  year: document.querySelector('.panel__year')?.textContent,
  summary: document.querySelector('.panel__summary')?.textContent,
  events: document.querySelectorAll('.event-item').length,
})));
await page.screenshot({ path: path.join(outDir, 'desktop-dragged.png') });

// 4. Search.
await page.type('.search__input', 'moon');
await new Promise((r) => setTimeout(r, 400));
log('search', await page.evaluate(() => ({
  expanded: document.querySelector('.search__input')?.getAttribute('aria-expanded'),
  results: [...document.querySelectorAll('.search-result__title')].map((el) => el.textContent),
})));
await page.screenshot({ path: path.join(outDir, 'desktop-search.png') });
await page.keyboard.press('Enter');
await new Promise((r) => setTimeout(r, 1200));
log('after search pick', await page.evaluate(() => ({
  url: location.search,
  year: document.querySelector('.panel__year')?.textContent,
  openTitle: document.querySelector('.event-item.is-open .event-row__title')?.textContent,
  query: document.querySelector('.search__input')?.value,
  pin: document.querySelector('.globe-pin__title')?.textContent,
})));

// 5. About dialog.
await page.click('.topbar__about');
await new Promise((r) => setTimeout(r, 300));
log('about', await page.evaluate(() => ({
  open: document.querySelector('dialog.about')?.open,
  title: document.querySelector('#about-title')?.textContent,
  h: document.querySelector('.about')?.getBoundingClientRect().height,
})));
await page.screenshot({ path: path.join(outDir, 'desktop-about.png') });
await page.keyboard.press('Escape');
await new Promise((r) => setTimeout(r, 300));
log('about closed', await page.evaluate(() => document.querySelector('dialog.about')?.open));

// 6. Play/pause.
await page.click('.play-button');
const before = await page.$eval('.panel__year', (el) => el.textContent);
await new Promise((r) => setTimeout(r, 2200));
const after = await page.$eval('.panel__year', (el) => el.textContent);
await page.click('.play-button');
log('playback', { before, after, url: await page.evaluate(() => location.search) });

// 7. Keyboard arrow + space.
await page.evaluate(() => document.querySelector('.panel__year')?.focus());
await page.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur());
await page.keyboard.press('ArrowRight');
const arrowYear = await page.$eval('.panel__year', (el) => el.textContent);
log('keyboard arrow', { arrowYear });

log('errors', errors);
await browser.close();
