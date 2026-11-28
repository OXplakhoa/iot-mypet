// Control check: measure the history cards in a real Node-RED dashboard stage.
// Usage: P3_URL=http://127.0.0.1:PORT P3_TAG=7rows node control/measure.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.P3_URL || 'http://127.0.0.1:49444';
const TAG = process.env.P3_TAG || 'run';
const OUT = path.join(__dirname, '..', 'evidence');

async function measure(browser, width, height, tag) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(BASE + '/ui/#!/1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await page.evaluate(() => { const t = document.querySelector('.mp-hist'); if (t) t.scrollIntoView({ block: 'center' }); });
  await page.waitForTimeout(500);

  const data = await page.evaluate(() => {
    const cards = [];
    document.querySelectorAll('.mp-hist').forEach(el => {
      const card = el.closest('.nr-dashboard-template');
      const scroll = el.querySelector('.mp-hist-scroll');
      const foot = el.querySelector('.mp-hist-foot');
      const cr = card.getBoundingClientRect();
      const fr = foot ? foot.getBoundingClientRect() : null;
      cards.push({
        cls: el.className,
        rows: el.querySelectorAll('tbody tr').length,
        cardH: Math.round(cr.height),
        contentH: el.scrollHeight,
        scrollH: scroll ? scroll.offsetHeight : null,
        scrollSH: scroll ? scroll.scrollHeight : null,
        footVisible: fr ? fr.bottom <= cr.bottom + 0.5 : null,
        footOverflowPx: fr ? Math.round(fr.bottom - cr.bottom) : null,
        bandPx: Math.round(cr.height - el.scrollHeight),
        text: el.innerText.replace(/\s+/g, ' ').trim().slice(0, 140)
      });
    });
    return {
      viewport: window.innerWidth + 'x' + window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
      cards
    };
  });

  const box = await page.evaluate(() => {
    const t = document.querySelector('.mp-hist');
    const card = t.closest('.nr-dashboard-cardpanel');
    const r = card.getBoundingClientRect();
    return { x: Math.max(0, r.x), y: Math.max(0, r.y), width: r.width, height: Math.min(r.height, 820) };
  });
  const shot = path.join(OUT, 'control-' + tag + '-' + width + '.png');
  await page.screenshot({ path: shot, clip: box });
  await page.close();
  return Object.assign({ screenshot: shot }, data);
}

(async () => {
  const browser = await chromium.launch();
  const wide = await measure(browser, 1440, 900, TAG);
  const mobile = await measure(browser, 390, 844, TAG);
  await browser.close();
  const out = { tag: TAG, url: BASE, wide, mobile };
  console.log(JSON.stringify(out, null, 1));
  fs.writeFileSync('/tmp/p3-measure-' + TAG + '.json', JSON.stringify(out, null, 1));
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
