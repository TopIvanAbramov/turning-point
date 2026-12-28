import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const base = process.argv[2] ?? 'http://127.0.0.1:5173/';
const axeSource = fs.readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=metal'],
});

let failures = 0;

async function audit(page, label) {
  await page.evaluate(axeSource);
  const violations = await page.evaluate(async () => {
    const result = await window.axe.run(document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
      },
    });
    return result.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.length,
      targets: violation.nodes.slice(0, 3).map((node) => node.target.join(' ')),
    }));
  });
  failures += violations.length;
  console.log(`${label}: ${violations.length === 0 ? 'no violations' : JSON.stringify(violations)}`);
}

// Desktop states.
{
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${base}?year=2026`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.globe-host canvas');
  await new Promise((resolve) => setTimeout(resolve, 900));
  await audit(page, 'desktop 2026');

  await page.goto(`${base}?year=1944`, { waitUntil: 'networkidle0' });
  await new Promise((resolve) => setTimeout(resolve, 900));
  await audit(page, 'desktop 1944');
  await page.click('.event-row');
  await new Promise((resolve) => setTimeout(resolve, 700));
  await audit(page, 'desktop 1944 event open');

  await page.click('.topbar__about');
  await new Promise((resolve) => setTimeout(resolve, 250));
  await audit(page, 'about dialog open');
  await page.keyboard.press('Escape');
  await new Promise((resolve) => setTimeout(resolve, 200));

  await page.click('.search__input');
  await page.type('.search__input', 'moon');
  await new Promise((resolve) => setTimeout(resolve, 300));
  await audit(page, 'search open');
  await page.close();
}

// Mobile states.
{
  const page = await browser.newPage();
  await page.setViewport({ width: 375, height: 812, isMobile: true, hasTouch: true });
  await page.goto(`${base}?year=2026`, { waitUntil: 'networkidle0' });
  await new Promise((resolve) => setTimeout(resolve, 900));
  await audit(page, 'mobile 2026');
  await page.goto(`${base}?year=1969&cat=disaster`, { waitUntil: 'networkidle0' });
  await new Promise((resolve) => setTimeout(resolve, 700));
  await audit(page, 'mobile filtered empty');
  await page.close();
}

await browser.close();
console.log(failures === 0 ? 'Accessibility checks passed.' : `${failures} violation group(s) found.`);
process.exitCode = failures === 0 ? 0 : 1;
