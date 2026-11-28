#!/usr/bin/env node
/** Build the UI-range fix candidate from the reviewed final snapshot. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const WORKSPACE = path.resolve(HERE, '..', '..', '..');
const SOURCE = path.join(WORKSPACE, 'work', 'hooks-stage-20261026', 'real-flows-range-ui-final.json');
const OUT = path.join(WORKSPACE, 'work', 'hooks-stage-20261026', 'real-flows-range-ui-fixed.json');
const SOURCE_SHA = 'd3bd502e036217a2e84970b73d42031b01ae4d074fb267d1743f9b55bba446b3';
const ALLOWED = new Set(['fn-hist-query', 'fn-hist-range-query', 'fn-hist-ui-result', 'fn-hist-setrange', 'ui-hist-today', 'ui-hist-week', 'ui-hist-daily', 'ui-hist-hourly', 'ui-hist-range-btn']);
const readFn = (name) => fs.readFileSync(path.join(HERE, name), 'utf8').replace(/\n$/, '');
const sha = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

if (sha(SOURCE) !== SOURCE_SHA) throw new Error(`source pin mismatch: ${sha(SOURCE)}`);
const source = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));
if (!Array.isArray(source) || source.length !== 132) throw new Error(`unexpected source nodes: ${source.length}`);
const byId = new Map(source.map((node) => [node.id, node]));
const clone = JSON.parse(JSON.stringify(source));
const target = (id) => {
  const node = clone.find((n) => n.id === id);
  if (!node) throw new Error(`missing node ${id}`);
  return node;
};

target('fn-hist-setrange').func = readFn('fn-hist-setrange.js');
target('fn-hist-query').func = readFn('fn-hist-query.js');
target('fn-hist-query').outputs = 2;
target('fn-hist-query').wires = [['hist-writer'], ['fn-hist-ui-result']];
target('fn-hist-range-query').func = readFn('fn-hist-range-query.js');
target('fn-hist-range-query').wires = [['hist-writer'], ['fn-hist-ui-result']];
target('fn-hist-ui-result').func = readFn('fn-hist-ui-result.js');
target('ui-hist-today').label = 'Hôm nay / khoảng';
target('ui-hist-week').label = '7 ngày / khoảng';
for (const id of ['ui-hist-daily', 'ui-hist-hourly']) {
  const node = target(id);
  node.format = node.format.replace('Chưa có dữ liệu 7 ngày.', 'Chưa có dữ liệu trong phạm vi đã chọn.');
  node.format = node.format.replace('Chưa có dữ liệu hôm nay.', 'Chưa có dữ liệu trong phạm vi đã chọn.');
  if (!node.format.includes('Chưa có dữ liệu trong phạm vi đã chọn.')) throw new Error(`empty text not updated: ${id}`);
}
target('ui-hist-range-btn').tooltip = 'Bỏ trống để dùng hôm nay; tối đa 366 ngày.';

for (const node of clone) {
  const original = byId.get(node.id);
  if (!original) throw new Error(`new node not allowed: ${node.id}`);
  if (!ALLOWED.has(node.id) && JSON.stringify(node) !== JSON.stringify(original)) {
    throw new Error(`forbidden node changed: ${node.id}`);
  }
}
if (clone.length !== source.length) throw new Error('node count changed');

const text = JSON.stringify(clone, null, 2) + '\n';
fs.writeFileSync(OUT, text, { mode: 0o644 });
fs.chmodSync(OUT, 0o644);
const meta = {
  source: SOURCE,
  source_sha256: SOURCE_SHA,
  output: OUT,
  output_sha256: crypto.createHash('sha256').update(text).digest('hex'),
  source_nodes: source.length,
  output_nodes: clone.length,
  changed_nodes: [...ALLOWED].filter((id) => JSON.stringify(byId.get(id)) !== JSON.stringify(target(id))),
};
fs.writeFileSync(path.join(HERE, 'candidate-meta.json'), JSON.stringify(meta, null, 2) + '\n');
process.stdout.write(JSON.stringify(meta, null, 2) + '\n');
