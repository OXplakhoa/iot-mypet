// Editor layout for the A2 flow (cosmetic only): functional groups on the MyPet and MyPet History tabs, every wire that
// crosses a group boundary replaced by one link out -> link in hop, nodes laid out in layers left -> right.
// Pure and deterministic: layoutFlow(nodes) -> new array. Only x, y, g, wires (to link nodes) change on existing nodes;
// new nodes are `grp-*` groups, `lo-*` link out and `li-*` link in. No function code, config, template or topic is touched.
'use strict';
const MAIN = '7f3a1b2c9d4e5f61', HIST = 'hist-tab';
// Lane = group, in top-to-bottom order. First regex that matches an id wins; no match on a laid-out node throws.
const LANES = {
  [MAIN]: [
    ['1. Nhận dữ liệu từ máy (MQTT vào)', /^(in-|fn-telemetry|fn-event|fn-ack$|fn-status$|fn-status-age|fn-freshness|fresh-tick|dbg-(telemetry|event|ack|status)|emqx-level-input|mp-chart-value|link-ack)/],
    ['2. Lệnh cho ăn (lịch, nút bấm, guard, MQTT ra)', /^(sched-|a2-sched-|s3-dispatch|s3-range-out|s3-correlate|fn-build-cmd|emqx-|dbg-cmd|fn-resolve|dbg-resolve|link-resolve|inject-resolve-refresh|fn-sweep|sweep-tick|link-timeout)/],
    ['3. Dashboard (trang chủ + Kỹ thuật)', /^(s3-|a2-|mp-ui)/],
    ['4. Telegram', /^(tg-|http-telegram|fn-telegram)/],
  ],
  [HIST]: [
    ['1. Ghi lịch sử vào MongoDB Atlas', /^(hist-link-in|hist-writer|hist-debug)/],
    ['2. Đọc lịch sử cho dashboard', /./],
  ],
};
const short = (s, n = 30) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const COL_W = 300, ROW_H = 60, X0 = 170;

function layoutFlow(input) {
  const f = JSON.parse(JSON.stringify(input));
  if (f.some(n => /^(grp|lo|li)-/.test(n.id))) throw new Error('layout: input already contains grp-/lo-/li- nodes');
  const ids = new Set(f.map(n => n.id)), byId = Object.fromEntries(f.map(n => [n.id, n]));
  const laneOf = {};
  for (const [tab, lanes] of Object.entries(LANES)) {
    const laid = f.filter(n => n.z === tab && n.x !== undefined);
    const bad = laid.filter(n => lanes.findIndex(([, re]) => re.test(n.id)) < 0).map(n => n.id);
    if (bad.length) throw new Error('layout: nodes not assigned to a group: ' + bad.join(', '));
    laid.forEach(n => { laneOf[n.id] = lanes.findIndex(([, re]) => re.test(n.id)); });
  }
  // ---- 1. cross-group wires -> link out / link in
  const inFor = {}, added = [], linkOut = new Set();
  for (const n of [...f]) {
    if (laneOf[n.id] === undefined || !n.wires) continue;
    n.wires = n.wires.map((port, pi) => {
      const keep = [], cross = [];
      port.forEach(d => {
        if (!ids.has(d)) throw new Error('layout: dangling wire ' + n.id + ' -> ' + d);
        if (laneOf[d] === undefined) throw new Error('layout: wire target outside the laid-out tabs ' + n.id + ' -> ' + d);
        if (byId[d].z !== n.z) throw new Error('layout: wire across tabs ' + n.id + ' -> ' + d);
        (laneOf[d] !== laneOf[n.id] ? cross : keep).push(d);
      });
      if (!cross.length) return port;
      const loId = `lo-${n.id}-${pi}`;
      const lo = { id: loId, type: 'link out', z: n.z, name: '→ ' + short(cross.map(d => byId[d].name || d).join(', '), 36), mode: 'link', l: true, links: [], x: 0, y: n.y, wires: [] };
      added.push(lo); laneOf[loId] = laneOf[n.id]; linkOut.add(loId);
      for (const d of cross) {
        let li = inFor[d];
        if (!li) {
          li = inFor[d] = { id: `li-${d}`, type: 'link in', z: n.z, name: '→ ' + short(byId[d].name || d), l: true, links: [], x: 0, y: byId[d].y, wires: [[d]] };
          added.push(li); laneOf[li.id] = laneOf[d];
        }
        lo.links.push(li.id); li.links.push(loId);
      }
      const out = []; let placed = false;                      // keep the wire order: the link takes the first crossing slot
      for (const d of port) { if (cross.includes(d)) { if (!placed) { out.push(loId); placed = true; } } else out.push(d); }
      return out;
    });
  }
  for (const a of added) { if (ids.has(a.id)) throw new Error('layout: id clash ' + a.id); ids.add(a.id); byId[a.id] = a; }
  f.push(...added);
  // ---- 2. layered layout per group, groups stacked per tab
  const out = [...f];
  for (const [tab, lanes] of Object.entries(LANES)) {
    const ns = f.filter(n => n.z === tab && laneOf[n.id] !== undefined);
    let top = 60;
    lanes.forEach(([name], li) => {
      const L = ns.filter(n => laneOf[n.id] === li);
      if (!L.length) return;
      const inL = new Set(L.map(n => n.id)), succ = {}, pred = {};
      L.forEach(n => { succ[n.id] = []; pred[n.id] = []; });
      L.forEach(n => (n.wires || []).flat().forEach(d => { if (inL.has(d) && d !== n.id) { succ[n.id].push(d); pred[d].push(n.id); } }));
      const st = {}, back = new Set();
      const dfs = u => { st[u] = 1; for (const v of succ[u]) { if (st[v] === 1) back.add(u + '>' + v); else if (!st[v]) dfs(v); } st[u] = 2; };
      [...L].sort((a, b) => (pred[a.id].length - pred[b.id].length) || (a.y - b.y) || (a.id < b.id ? -1 : 1)).forEach(n => { if (!st[n.id]) dfs(n.id); });
      const P = v => pred[v].filter(u => !back.has(u + '>' + v)), S = u => succ[u].filter(v => !back.has(u + '>' + v));
      const layer = {}, lv = u => { if (layer[u] !== undefined) return layer[u]; layer[u] = 0; const p = P(u); return layer[u] = p.length ? Math.max(...p.map(lv)) + 1 : 0; };
      L.forEach(n => lv(n.id));
      const outs = L.filter(n => linkOut.has(n.id));
      if (outs.length) { const m = Math.max(...L.filter(n => !linkOut.has(n.id)).map(n => layer[n.id]), 0) + 1; outs.forEach(n => { layer[n.id] = m; }); }  // link out = right edge
      const cols = []; L.forEach(n => (cols[layer[n.id]] ??= []).push(n));
      cols.forEach(c => c && c.sort((a, b) => (a.y - b.y) || (a.id < b.id ? -1 : 1)));
      const pos = {}; cols.forEach(c => c && c.forEach((n, i) => pos[n.id] = i));
      for (let it = 0; it < 10; it++) {
        for (let l = 1; l < cols.length; l++) if (cols[l]) { const bc = n => { const p = P(n.id); return p.length ? p.reduce((s, u) => s + pos[u], 0) / p.length : pos[n.id]; }; cols[l].sort((a, b) => (bc(a) - bc(b)) || (a.id < b.id ? -1 : 1)); cols[l].forEach((n, i) => pos[n.id] = i); }
        for (let l = cols.length - 2; l >= 0; l--) if (cols[l]) { const bc = n => { const s = S(n.id); return s.length ? s.reduce((x, v) => x + pos[v], 0) / s.length : pos[n.id]; }; cols[l].sort((a, b) => (bc(a) - bc(b)) || (a.id < b.id ? -1 : 1)); cols[l].forEach((n, i) => pos[n.id] = i); }
      }
      let rows = 0;
      cols.forEach((c, l) => c && c.forEach((n, i) => { n.x = X0 + l * COL_W; n.y = top + 60 + i * ROW_H; rows = Math.max(rows, i + 1); }));
      const gid = 'grp-' + tab.slice(0, 6) + '-' + (li + 1), h = 60 + rows * ROW_H;
      out.push({ id: gid, type: 'group', z: tab, name, style: { label: true, stroke: '#999999', fill: '#f4efe6', 'fill-opacity': '0.5', color: '#3a3a3a' },
        nodes: L.map(n => n.id), x: 14, y: top, w: X0 + (cols.length - 1) * COL_W + 250, h });
      L.forEach(n => { n.g = gid; });
      top += h + 40;
    });
  }
  return out;
}
module.exports = { layoutFlow, LANES, MAIN, HIST };
