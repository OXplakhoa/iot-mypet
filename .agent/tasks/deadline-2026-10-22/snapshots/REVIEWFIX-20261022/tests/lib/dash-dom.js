#!/usr/bin/env node
// evidence/W07/lib/dash-dom.js - rendered-dashboard evidence for the staging suite.
//
// Loads the node-red-dashboard in a headless Chromium and checks that the
// expected values are really in the RENDERED DOM (the dashboard is an Angular
// SPA that receives the values over /ui/socket.io/, so this is end-to-end UI
// evidence, not a check of a file the test wrote).
//
//   usage: dash-dom.js <url> <expected-text> [expected-text ...]
//   env:   DASH_CHROME       path of the Chromium/Chrome binary (optional)
//          DASH_TIMEOUT_MS  how long to wait for the text (default 20000)
//
// Exit codes: 0 = every expected text was found, 1 = a text is missing,
//             2 = bad usage, 3 = no playwright module, 4 = launch/navigation error.
'use strict';

const args = process.argv.slice(2);
const url = args[0];
const expected = args.slice(1);

if (!url || expected.length === 0) {
  console.error('usage: dash-dom.js <url> <expected-text> [expected-text ...]');
  process.exit(2);
}

function loadPlaywright() {
  const tried = [];
  for (const name of ['playwright', 'playwright-core']) {
    try {
      return require(name);
    } catch (e) {
      tried.push(name + ': ' + (e && e.code ? e.code : e.message));
    }
  }
  console.error('dash-dom: cannot resolve playwright/playwright-core (' + tried.join(' | ') + ')');
  process.exit(3);
}

function snippet(text, needle) {
  const i = text.indexOf(needle);
  if (i < 0) return '';
  return text.slice(Math.max(0, i - 80), i + needle.length + 80).replace(/\s+/g, ' ').trim();
}

(async () => {
  const pw = loadPlaywright();
  const timeout = Number(process.env.DASH_TIMEOUT_MS || 20000);
  const launchOptions = {
    headless: true,
    ignoreHTTPSErrors: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  };
  if (process.env.DASH_CHROME) launchOptions.executablePath = process.env.DASH_CHROME;

  let browser = null;
  try {
    browser = await pw.chromium.launch(launchOptions);
    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeout });

    // The dashboard is an Angular SPA: until it has received the ui config over
    // /ui/socket.io/ the page body is a PLACEHOLDER ("Please add some UI nodes
    // to your flow and redeploy"), not the widgets. Right after a runtime
    // restart that handshake can take several seconds, so a placeholder is
    // treated as "not booted yet" and the poll keeps waiting instead of
    // reporting the values as missing.
    const PLACEHOLDER_RE = /Please add some UI nodes|Loading\u2026|Loading\.\.\./i;
    const deadline = Date.now() + timeout;
    const found = new Set();
    let text = '';
    let booted = false;
    while (Date.now() < deadline) {
      text = await page.evaluate(() => (document.body ? document.body.innerText : ''));
      if (!booted && text.trim().length > 0 && !PLACEHOLDER_RE.test(text)) {
        booted = true;
        console.log('BOOTED after ' + Math.round((Date.now() - (deadline - timeout)) / 1000) + 's');
      }
      if (booted) {
        for (const needle of expected) {
          if (!found.has(needle) && text.includes(needle)) found.add(needle);
        }
        if (found.size === expected.length) break;
      }
      await page.waitForTimeout(500);
    }

    let missing = 0;
    for (const needle of expected) {
      if (found.has(needle)) {
        console.log('FOUND ' + JSON.stringify(needle) + ' :: ' + snippet(text, needle));
      } else {
        missing += 1;
        console.log('MISSING ' + JSON.stringify(needle));
      }
    }

    if (missing > 0) {
      console.log('---- dashboard text (first 1500 chars) ----');
      console.log(text.slice(0, 1500));
      await browser.close();
      process.exit(1);
    }
    await browser.close();
    process.exit(0);
  } catch (e) {
    console.error('dash-dom: ' + (e && e.stack ? e.stack : String(e)));
    if (browser) {
      try { await browser.close(); } catch (_) { /* ignore */ }
    }
    process.exit(4);
  }
})();
