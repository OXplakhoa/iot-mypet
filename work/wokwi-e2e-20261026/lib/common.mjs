import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { createRequire } from 'node:module';

export const WORKSPACE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..', '..');
export const SLICE = path.join(WORKSPACE, 'work', 'wokwi-e2e-20261026');
export const CANDIDATE = path.join(WORKSPACE, 'work', 'history-s3b2-20261026');
export const DEFAULT_SOURCE = path.join(WORKSPACE, 'work', 'hooks-stage-20261026', 'real-flows-range-ui-final.json');
export const DEFAULT_CREDENTIALS = path.join(WORKSPACE, 'mosquitto', 'private', 'demo-credentials.txt');
export const DEFAULT_CA = path.join(WORKSPACE, 'mosquitto', 'private', 'certs', 'ca.crt');

export function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

export function sha256Text(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function readCredentials(file = DEFAULT_CREDENTIALS) {
  const raw = fs.readFileSync(file, 'utf8');
  const out = new Map();
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1);
    if (!/^[A-Za-z0-9_-]+$/.test(key) || value.length === 0) continue;
    out.set(key, value);
  }
  return out;
}

export function requireAccount(creds, name) {
  const value = creds.get(name);
  if (!value) throw new Error(`credential account missing: ${name}`);
  return value;
}

export function redact(text, secrets) {
  let result = String(text);
  for (const secret of secrets) {
    if (!secret) continue;
    result = result.split(secret).join('<redacted>');
  }
  return result;
}

export function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : null;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

export async function waitFor(predicate, timeoutMs, label, intervalMs = 100) {
  const started = Date.now();
  for (;;) {
    let value;
    try {
      value = await predicate();
    } catch (error) {
      if (Date.now() - started > timeoutMs) throw new Error(`${label}: ${error.message}`);
      value = undefined;
    }
    if (value) return value;
    if (Date.now() - started > timeoutMs) throw new Error(`timeout: ${label}`);
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}

export async function httpText(base, pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, {
    ...options,
    signal: AbortSignal.timeout(options.timeoutMs || 15000),
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, text };
}

export async function httpJson(base, pathname, options = {}) {
  const headers = { ...(options.headers || {}) };
  let body = options.body;
  if (body !== undefined && typeof body !== 'string') {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const result = await httpText(base, pathname, { ...options, headers, body });
  let json = null;
  try { json = JSON.parse(result.text); } catch {}
  return { ...result, json };
}

export function candidateRequire() {
  return createRequire(path.join(CANDIDATE, 'package.json'));
}

export function loadMqtt() {
  return candidateRequire()('mqtt');
}

export function loadSqlite3() {
  return candidateRequire()('sqlite3');
}

export function openSqlite(file) {
  const sqlite3 = loadSqlite3();
  return new sqlite3.Database(file, sqlite3.OPEN_READONLY);
}

export function sqlGet(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (error, row) => (error ? reject(error) : resolve(row)));
  });
}

export function sqlAll(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (error, rows) => (error ? reject(error) : resolve(rows)));
  });
}

export function sqlExec(db, sql) {
  return new Promise((resolve, reject) => {
    db.exec(sql, (error) => (error ? reject(error) : resolve()));
  });
}

export function closeSqlite(db) {
  return new Promise((resolve) => db.close(() => resolve()));
}

export function ensurePrivateDir(dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.chmodSync(dir, 0o700);
  return dir;
}

export function writePrivate(file, data) {
  fs.writeFileSync(file, data, { mode: 0o600 });
  fs.chmodSync(file, 0o600);
}

export function nowIso() {
  return new Date().toISOString();
}

export function uniqueSuffix() {
  return `${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
}
