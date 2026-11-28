// Control check: exercise the >48h range path on the stage dashboard.
// Not part of the Implement candidate; evidence only.
const { chromium } = require('playwright');
const fs = require('fs');

const BASE = process.env.P3_STAGE_URL || 'http://127.0.0.1:49444';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + '/ui/#!/1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  const inputs = page.locator('input');
  async function pick(idx, label) {
    await inputs.nth(idx).click();
    await page.waitForTimeout(600);
    const cell = page.locator('[aria-label="' + label + '"]').first();
    await cell.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await cell.click({ force: true });
    await page.waitForTimeout(500);
  }

  await pick(0, 'Saturday October 24 2026');
  await pick(1, 'Tuesday October 27 2026');

  const vals = await page.evaluate(() => Array.from(document.querySelectorAll('input')).map(i => i.value));
  const btn = page.getByRole('button', { name: 'Xem khoảng' });
  await btn.first().click();
  await page.waitForTimeout(4000);

  const after = await page.evaluate(() => {
    const hourly = document.querySelector('.mp-hist-hourly');
    const status = document.querySelector('.mp-status');
    return {
      hourlyText: hourly ? hourly.innerText.replace(/\s+/g, ' ').trim() : null,
      hourlyRows: hourly ? hourly.querySelectorAll('tbody tr').length : null,
      statusText: status ? status.innerText.trim() : null,
      dailyRows: document.querySelectorAll('.mp-hist tbody tr').length,
      texts: Array.from(document.querySelectorAll('.nr-dashboard-text')).map(e => e.innerText.replace(/\s+/g, ' ').trim()).slice(0, 8)
    };
  });

  console.log(JSON.stringify({ vals, after }, null, 1));
  fs.writeFileSync('/tmp/p3-range.json', JSON.stringify({ vals, after }, null, 1));
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
