// Control check: range mode labels + skip note, screenshot included.
const { chromium } = require('playwright');
const fs = require('fs');

const BASE = process.env.P3_STAGE_URL || 'http://127.0.0.1:50409';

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
  await page.getByRole('button', { name: 'Xem khoảng' }).first().click();
  await page.waitForTimeout(4000);
  const out = await page.evaluate(() => {
    const texts = Array.from(document.querySelectorAll('.nr-dashboard-text')).map(e => ({
      label: (e.querySelector('.label') || {}).innerText || '',
      value: (e.querySelector('.value') || {}).innerText || ''
    }));
    const hourly = document.querySelector('.mp-hist-hourly');
    return {
      summary: texts.slice(0, 3),
      hourlyNote: hourly ? hourly.querySelector('.mp-hist-note') : null,
      hourlyText: hourly ? hourly.innerText.replace(/\s+/g, ' ').trim() : null,
      statusText: (document.querySelector('.mp-status') || {}).innerText || '',
      hourlyEmptyBlocks: hourly ? hourly.querySelectorAll('.mp-hist-empty').length : null
    };
  });
  await page.evaluate(() => { const t = document.querySelector('.mp-hist'); if (t) t.scrollIntoView({ block: 'center' }); });
  await page.waitForTimeout(500);
  const box = await page.evaluate(() => {
    const t = document.querySelector('.mp-hist');
    const card = t.closest('.nr-dashboard-cardpanel');
    const r = card.getBoundingClientRect();
    return { x: Math.max(0, r.x), y: Math.max(0, r.y), width: r.width, height: Math.min(r.height, 700) };
  });
  await page.screenshot({ path: require('path').join(__dirname, '..', 'evidence', 'control-range-1440.png'), clip: box });
  console.log(JSON.stringify(out, null, 1));
  fs.writeFileSync('/tmp/p3-range-labels.json', JSON.stringify(out, null, 1));
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
