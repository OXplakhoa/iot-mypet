#!/usr/bin/env node
/**
 * Build a private Wokwi copy of the production firmware for the production
 * topics (iotmypet27/feeder01) through the production TLS broker.
 *
 * The production source is read-only. A temp copy outside the repo gets the
 * private CA, feeder01 credentials from mosquitto/private/demo-credentials.txt,
 * and the tunnel host/port. Credentials never enter argv, stdout, logs, or the
 * repo. The temp tree is mode 0700 and must be deleted after the Wokwi run.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import { parseArgs } from 'node:util';

const WS = path.resolve(new URL('.', import.meta.url).pathname, '..', '..');
const CREDENTIALS = path.join(WS, 'mosquitto', 'private', 'demo-credentials.txt');
const CA = path.join(WS, 'mosquitto', 'private', 'certs', 'ca.crt');
const SOURCE = path.join(WS, 'firmware', 'pet_feeder_esp32');

const { values } = parseArgs({
  options: {
    host: { type: 'string' },
    port: { type: 'string' },
    ca: { type: 'string', default: CA },
    credentials: { type: 'string', default: CREDENTIALS },
    source: { type: 'string', default: SOURCE },
    out: { type: 'string' },
    pio: { type: 'string', default: process.env.PIO || path.join(os.homedir(), 'Library', 'Python', '3.14', 'bin', 'pio') },
    'skip-build': { type: 'boolean', default: false },
    'wokwi-clock-relax': { type: 'boolean', default: false },
    'simulation-yield-ms': { type: 'string', default: '0' },
  },
});
if (!values.host || !values.port) throw new Error('--host and --port are required (public tunnel endpoint)');
const host = values.host;
const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('--port must be 1..65535');
const out = path.resolve(values.out || path.join(os.homedir(), 'Library', 'Caches', 'iot-mypet', 'wokwi-prod', `feeder-${port}`));
const rel = path.relative(WS, out);
if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) throw new Error('refusing to put private build inside repository');
if (!fs.existsSync(path.join(values.source, 'src', 'main.cpp'))) throw new Error('source main.cpp missing');
if (!fs.existsSync(values.ca)) throw new Error('CA missing');
if (!fs.existsSync(values.credentials)) throw new Error('private credentials missing');
if (![0, 10].includes(Number(values['simulation-yield-ms']))) throw new Error('simulation-yield-ms must be 0 or 10');

const creds = new Map();
for (const line of fs.readFileSync(values.credentials, 'utf8').split(/\r?\n/)) {
  const t = line.trim();
  if (!t || t.startsWith('#')) continue;
  const i = t.indexOf('=');
  if (i > 0) creds.set(t.slice(0, i).trim(), t.slice(i + 1));
}
const password = creds.get('feeder01');
if (!password) throw new Error('feeder01 credential missing');
const secrets = [password];
const ca = fs.readFileSync(values.ca, 'utf8').trim();
if (!ca.includes('BEGIN CERTIFICATE')) throw new Error('CA is not PEM');

fs.mkdirSync(out, { recursive: true, mode: 0o700 });
fs.chmodSync(out, 0o700);
const srcDir = path.join(out, 'src');
fs.mkdirSync(srcDir, { recursive: true, mode: 0o700 });
const files = ['main.cpp', 'feed_controller.h', 'cmd_parser.h', 'mqtt_outbox.h', 'net_retry.h'];
const sourceHashes = {};
for (const f of files) {
  const from = path.join(values.source, 'src', f);
  const to = path.join(srcDir, f);
  fs.copyFileSync(from, to);
  fs.chmodSync(to, 0o600);
  sourceHashes[f] = sha256(from);
}
for (const f of ['platformio.ini', 'diagram.json']) {
  fs.copyFileSync(path.join(values.source, f), path.join(out, f));
  fs.chmodSync(path.join(out, f), 0o600);
}
fs.writeFileSync(path.join(srcDir, 'ca_cert.h'), `#pragma once
// Generated from the public MyPet CA. No private key is copied.
const char MQTT_CA_CERT[] PROGMEM = R"PEM(
${ca}
)PEM";
`, { mode: 0o600 });
fs.writeFileSync(path.join(srcDir, 'prod_secrets.h'), `#pragma once
// PRIVATE TEMP BUILD — never copy back to the repository.
#define MQTT_HOST_OVERRIDE ${JSON.stringify(host)}
#define MQTT_PORT ${port}
#define MQTT_USER_OVERRIDE "feeder01"
#define MQTT_PASS_OVERRIDE ${JSON.stringify(password)}
`, { mode: 0o600 });

let main = fs.readFileSync(path.join(srcDir, 'main.cpp'), 'utf8');
const includeNeedle = '#include "ca_cert.h"  // generated locally (provision.sh fw-header); see ca_cert.h.example';
if (!main.includes(includeNeedle)) throw new Error('main.cpp include anchor absent');
main = main.replace(includeNeedle, includeNeedle + '\n#include "prod_secrets.h"');
let mainYield = false;
if (Number(values['simulation-yield-ms']) > 0) {
  const loopEnd = '  updateIndicators();\n}';
  if (main.split(loopEnd).length !== 2) throw new Error('main.cpp loop-end anchor absent');
  main = main.replace(loopEnd, '  updateIndicators();\n  // WOKWI-ONLY yield; production source is unchanged.\n  delay(10);\n}');
  mainYield = true;
}
fs.writeFileSync(path.join(srcDir, 'main.cpp'), main, { mode: 0o600 });

let relax = false;
if (values['wokwi-clock-relax']) {
  const fcPath = path.join(srcDir, 'feed_controller.h');
  let fc = fs.readFileSync(fcPath, 'utf8');
  const old = '    if (age < -kClockSkewToleranceMs || age > ttl) {';
  const neu = '    // WOKWI-ONLY clock tolerance: the emulated RTC starts at simulation time\n'
    + '    // and runs slower than wall time. Production source keeps the narrow guard.\n'
    + '    constexpr int64_t kWokwiClockToleranceMs = 600000;\n'
    + '    if (age < -(kClockSkewToleranceMs + kWokwiClockToleranceMs)\n'
    + '        || age > (ttl + kWokwiClockToleranceMs)) {';
  if (!fc.includes(old)) throw new Error('feed_controller freshness anchor absent');
  fc = fc.replace(old, neu);
  fs.writeFileSync(fcPath, fc, { mode: 0o600 });
  relax = true;
}

const wokwiToml = "[wokwi]\nversion = 1\nfirmware = '.pio/build/esp32dev/firmware.bin'\n";
fs.writeFileSync(path.join(out, 'wokwi.toml'), wokwiToml, { mode: 0o600 });

if (values['skip-build']) {
  const patch = {
    status: 'PATCH_READY', host, port, account: 'feeder01', topics: 'iotmypet27/feeder01/*',
    clock_relax: relax, simulation_yield_ms: Number(values['simulation-yield-ms']),
    source_hashes: sourceHashes, source_unchanged: true, secret_header: 'src/prod_secrets.h',
    note: 'No build; private header exists only in this temp tree.',
  };
  fs.writeFileSync(path.join(out, 'PATCH_READY.json'), JSON.stringify(patch, null, 2) + '\n', { mode: 0o600 });
  process.stdout.write(JSON.stringify(patch, null, 2) + '\n');
  process.exit(0);
}

const buildLog = path.join(out, 'build.log');
const child = spawn(values.pio, ['run', '-d', out, '-e', 'esp32dev'], {
  cwd: out,
  env: { ...process.env, PLATFORMIO_SETTING_ENABLE_TELEMETRY: 'no' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const stream = fs.createWriteStream(buildLog, { mode: 0o600 });
const redact = (s) => String(s).split(password).join('<redacted>');
child.stdout.on('data', (d) => stream.write(redact(d)));
child.stderr.on('data', (d) => stream.write(redact(d)));
const result = await new Promise((resolve) => {
  const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch {} }, 240000);
  child.on('error', (e) => { clearTimeout(timer); resolve({ code: null, signal: null, error: e }); });
  child.on('exit', (code, signal) => { clearTimeout(timer); resolve({ code, signal }); });
});
stream.end();
if (result.error || result.code !== 0) {
  const tail = fs.existsSync(buildLog) ? fs.readFileSync(buildLog, 'utf8').split('\n').slice(-25).join('\n') : '';
  throw new Error(`PlatformIO build failed: ${redact(result.error?.message || `exit ${result.code} ${result.signal || ''}`)}\n${redact(tail)}`);
}
const bin = path.join(out, '.pio', 'build', 'esp32dev', 'firmware.bin');
const elf = path.join(out, '.pio', 'build', 'esp32dev', 'firmware.elf');
if (!fs.existsSync(bin) || !fs.existsSync(elf)) throw new Error('firmware artifacts missing');
const bytes = fs.readFileSync(bin);
const text = bytes.toString('latin1');
if (!text.includes('iotmypet27/feeder01/telemetry')) throw new Error('production telemetry topic missing');
if (!text.includes('iotmypet27/feeder01/cmd')) throw new Error('production cmd topic missing');
if (text.includes('iotmypet27/testbed/')) throw new Error('testbed topic found in production build');
if (!text.includes('BEGIN CERTIFICATE')) throw new Error('CA missing in firmware');
const ready = {
  status: 'READY', created_at_utc: new Date().toISOString(), project_dir: out,
  host, port, account: 'feeder01', topics: 'iotmypet27/feeder01/{telemetry,event,status,cmd,ack}',
  clock_relax: relax, simulation_yield_ms: Number(values['simulation-yield-ms']),
  firmware_bin_sha256: sha256(bin), firmware_bin_bytes: bytes.length,
  source_hashes: sourceHashes, source_unchanged: true,
  production_topic_present: true, testbed_topic_present: false, ca_present: true,
  wokwi_toml_has_elf: false,
  warning: 'Private temp tree contains feeder01 credential; delete after the Wokwi run.',
};
fs.writeFileSync(path.join(out, 'BUILD_READY.json'), JSON.stringify(ready, null, 2) + '\n', { mode: 0o600 });
process.stdout.write(JSON.stringify(ready, null, 2) + '\n');

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
