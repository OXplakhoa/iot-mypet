// Cosmetic layout for the A2 flow: groups by function, layered left->right inside each group.
// Changes only x/y, adds group nodes and the `g` field. Never touches wires or node config.
const LANES = {
  '7f3a1b2c9d4e5f61': [
    ['1. Nhận dữ liệu từ máy (MQTT vào)', /^(in-|fn-telemetry|fn-event|fn-ack$|fn-status$|fn-status-age|fn-freshness|fresh-tick|dbg-(telemetry|event|ack|status)|emqx-level-input|mp-chart-value|link-ack)/],
    ['2. Lệnh cho ăn (lịch, nút bấm, guard, MQTT ra)', /^(sched-|s3-dispatch|s3-correlate|fn-build-cmd|emqx-|dbg-cmd|fn-resolve|dbg-resolve|link-resolve|inject-resolve-refresh|fn-sweep|sweep-tick|link-timeout)/],
    ['3. Dashboard (trang chủ + Kỹ thuật)', /^(s3-|a2-|mp-ui)/],
    ['4. Telegram', /^(tg-|http-telegram|fn-telegram)/],
  ],
  'hist-tab': [
    ['1. Ghi lịch sử vào MongoDB Atlas', /^(hist-link-in|hist-writer|hist-debug)/],
    ['2. Đọc lịch sử cho dashboard', /./],
  ],
};
function layout(flows) {
  const f = flows.filter(n => !(n.type === 'group' && String(n.id).startsWith('grp-')));
  f.forEach(n => { if (String(n.g || '').startsWith('grp-')) delete n.g; });
  const out = [...f];
  for (const [tab, lanes] of Object.entries(LANES)) {
    const ns = f.filter(n => n.z === tab && n.x !== undefined);
    const lane = {}; const ov = flows.__laneOf || {};
    for (const n of ns) lane[n.id] = (flows.__laneOf && flows.__laneOf[n.id] !== undefined) ? flows.__laneOf[n.id] : lanes.findIndex(([, re]) => re.test(n.id));
    const unassigned = ns.filter(n => lane[n.id] < 0).map(n => n.id);
    if (unassigned.length) throw new Error('layout: unassigned nodes ' + unassigned.join(','));
    let top = 60;
    lanes.forEach(([name], li) => {
      const L = ns.filter(n => lane[n.id] === li);
      if (!L.length) return;
      const ids = new Set(L.map(n => n.id));
      const succ = {}, pred = {};
      L.forEach(n => { succ[n.id] = []; pred[n.id] = []; });
      L.forEach(n => (n.wires || []).flat().forEach(d => { if (ids.has(d) && d !== n.id) { succ[n.id].push(d); pred[d].push(n.id); } }));
      const st = {}, back = new Set();
      const dfs = u => { st[u] = 1; for (const v of succ[u]) { if (st[v] === 1) back.add(u + '>' + v); else if (!st[v]) dfs(v); } st[u] = 2; };
      [...L].sort((a, b) => (pred[a.id].length - pred[b.id].length) || (a.y - b.y)).forEach(n => { if (!st[n.id]) dfs(n.id); });
      const P = v => pred[v].filter(u => !back.has(u + '>' + v)), S = u => succ[u].filter(v => !back.has(u + '>' + v));
      const layer = {}; const lv = u => { if (layer[u] !== undefined) return layer[u]; layer[u] = 0; const p = P(u); return layer[u] = p.length ? Math.max(...p.map(lv)) + 1 : 0; };
      L.forEach(n => lv(n.id));
      const cols = []; L.forEach(n => (cols[layer[n.id]] ??= []).push(n));
      cols.forEach(c => c && c.sort((a, b) => a.y - b.y));
      const pos = {}; cols.forEach(c => c && c.forEach((n, i) => pos[n.id] = i));
      for (let it = 0; it < 10; it++) {
        for (let l = 1; l < cols.length; l++) if (cols[l]) { const bc = n => { const p = P(n.id); return p.length ? p.reduce((s, u) => s + pos[u], 0) / p.length : pos[n.id]; }; cols[l].sort((a, b) => bc(a) - bc(b)); cols[l].forEach((n, i) => pos[n.id] = i); }
        for (let l = cols.length - 2; l >= 0; l--) if (cols[l]) { const bc = n => { const s = S(n.id); return s.length ? s.reduce((x, v) => x + pos[v], 0) / s.length : pos[n.id]; }; cols[l].sort((a, b) => bc(a) - bc(b)); cols[l].forEach((n, i) => pos[n.id] = i); }
      }
      const colW = 300, rowH = 60;
      let rows = 0;
      cols.forEach((c, l) => c && c.forEach((n, i) => { n.x = 170 + l * colW; n.y = top + 60 + i * rowH; rows = Math.max(rows, i + 1); }));
      const gid = 'grp-' + tab.slice(0, 6) + '-' + (li + 1);
      const h = 60 + rows * rowH;
      out.push({ id: gid, type: 'group', z: tab, name: name, style: { label: true, stroke: '#999999', fill: '#f4efe6', 'fill-opacity': '0.5', color: '#3a3a3a' },
        nodes: L.map(n => n.id), x: 14, y: top, w: 170 + (cols.length - 1) * colW + 250, h });
      L.forEach(n => { n.g = gid; });
      top += h + 40;
    });
  }
  return out;
}
module.exports = { layout, LANES };
if (require.main === module) {
  const fs = require('fs'); const [, , inp, outp] = process.argv;
  const a = JSON.parse(fs.readFileSync(inp)); const b = layout(JSON.parse(fs.readFileSync(inp)));
  const byId = Object.fromEntries(b.map(n => [n.id, n])); let diff = 0;
  a.forEach(o => { const n = byId[o.id]; for (const k of new Set([...Object.keys(o), ...Object.keys(n)])) { if (['x', 'y', 'g'].includes(k)) continue; if (JSON.stringify(o[k]) !== JSON.stringify(n[k])) { diff++; console.log('diff', o.id, k); } } });
  console.log('non-layout diffs', diff, 'groups added', b.length - a.length);
  fs.writeFileSync(outp, JSON.stringify(b, null, 2));
}
