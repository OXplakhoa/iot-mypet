// Control check: measure the shipped "Từng cữ" card on a given dashboard URL.
const { chromium } = require('playwright');

const BASE = process.env.PB_URL || 'http://127.0.0.1:1880';
const PREFIX = process.env.PB_PREFIX || 'control-prod-ledger';
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const out = {};
  for (const [w, h, tag] of [[1440, 900, '1440'], [390, 844, '390']]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto(BASE + '/ui/#!/1', { waitUntil: 'networkidle' });
    await page.waitForTimeout(5500);
    const m = await page.evaluate(() => {
      const el = Array.from(document.querySelectorAll('.mp-hist')).find((e) => e.innerText.toLowerCase().includes('từng cữ'));
      if (!el) return { missing: true };
      const card = el.closest('.nr-dashboard-template');
      const cr = card.getBoundingClientRect();
      const foot = el.querySelector('.mp-hist-foot');
      const fr = foot ? foot.getBoundingClientRect() : null;
      return {
        rows: el.querySelectorAll('tbody tr').length,
        cardH: Math.round(cr.height),
        contentH: el.scrollHeight,
        footVisible: fr ? fr.bottom <= cr.bottom + 0.5 : null,
        overflow: fr ? Math.round(fr.bottom - cr.bottom) : null,
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        text: el.innerText.replace(/\s+/g, ' ').slice(0, 260)
      };
    });
    out[tag] = m;
    const target = page.locator('.mp-hist', { hasText: 'Từng cữ' }).first();
    await target.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    const card = target.locator('xpath=ancestor::div[contains(@class,nr-dashboard-cardpanel)][1]');
    const file = path.join(__dirname, '..', 'evidence', PREFIX + '-' + tag + '.png');
    await card.screenshot({ path: file });
    out[tag].screenshot = file;
    await page.close();
  }
  await browser.close();
  console.log(JSON.stringify(out, null, 1));
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
