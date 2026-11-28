import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const checks = [];

function check(name, ok, detail) {
  checks.push({ name, ok: Boolean(ok), detail: detail || null });
}

function lum(hex) {
  const h = hex.replace('#', '');
  const vals = [0, 2, 4].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; });
  const f = vals.map(function (c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
}

function ratio(a, b) {
  const la = lum(a), lb = lum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

check('language is Vietnamese', html.includes('lang="vi"'));
check('viewport meta present', html.includes('name="viewport"'));
check('no external http assets', !/https?:\/\//i.test(html));
check('table caption present', html.includes('<caption'));
check('column scopes cover five columns', (html.match(/scope="col"/g) || []).length >= 7);
check('day group scopes present', (html.match(/scope="colgroup"/g) || []).length === 2);
check('two day groups in ledger', (html.match(/<tr[^>]*data-day-group="2[67]"/g) || []).length === 7);
check('history summary is live', html.includes('id="historySummary"') && html.includes('aria-live="polite"'));
check('command gate is live', html.includes('id="gate"') && html.includes('aria-live="polite"'));
check('error alert role present', html.includes('role="alert"'));
check('skip link present', html.includes('class="skip"'));
check('reduced motion respected', html.includes('prefers-reduced-motion'));
check('four prototype states', (html.match(/data-state="/g) || []).length === 4);
check('four range controls', (html.match(/data-range="/g) || []).length === 4);
check('mobile ledger rule present', html.includes('@media (max-width:640px)') && html.includes('grid-template-columns:1fr auto'));
check('tabular numerals declared', html.includes('font-variant-numeric:tabular-nums'));
check('no dark mode in v1', html.includes('name="color-scheme" content="light"') && !html.includes('prefers-color-scheme'));
check('history missing is em dash, not zero', html.includes('gram-value missing') && html.includes('không bị tính là 0 g'));

const contrasts = [
  ['ink on paper', '#22201C', '#F3EDE1', 4.5],
  ['muted on panel', '#6F685C', '#FBF7EF', 4.5],
  ['pine on paper', '#23584C', '#F3EDE1', 4.5],
  ['pine ink on pine soft', '#1B463D', '#E2EEE7', 4.5],
  ['ember ink on paper', '#8F3F24', '#F3EDE1', 4.5],
  ['ember ink on ember soft', '#8F3F24', '#F5E2D8', 4.5],
  ['brass ink on brass soft', '#7A5F12', '#F1E5C5', 4.5],
  ['white on pine', '#FFFDF8', '#23584C', 4.5]
];
for (const pair of contrasts) {
  const value = ratio(pair[1], pair[2]);
  check('contrast ' + pair[0], value >= pair[3], value.toFixed(2));
}

const passed = checks.filter(function (c) { return c.ok; }).length;
const failed = checks.length - passed;
const result = {
  status: failed === 0 ? 'PASS' : 'FAIL',
  checks: checks.length,
  passed,
  failed,
  open: checks.filter(function (c) { return !c.ok; })
};
fs.writeFileSync(path.join(here, 'check-result.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));
if (failed > 0) process.exit(1);
