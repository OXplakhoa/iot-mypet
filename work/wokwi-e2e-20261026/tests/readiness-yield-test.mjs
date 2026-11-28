#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(HERE, '..', '..', '..');
const RUNNER = path.join(ROOT, 'work', 'wokwi-e2e-20261026', 'run-stage-e2e.mjs');
const PREPARE = path.join(ROOT, 'work', 'wokwi-e2e-20261026', 'prepare-firmware.mjs');
const OUT = path.join(ROOT, 'work', 'wokwi-e2e-20261026', 'evidence', 'readiness-yield-test.json');
const MAIN_PIN = 'b4c007403abd667784bebc4ea6c74d189feba508541b2203fe088d09a19f3f30';
const SKETCH_PIN = 'b4c007403abd667784bebc4ea6c74d189feba508541b2203fe088d09a19f3f30';
const WEEK2_PIN = '4042376d2a2029ce7d926245dd54c184419441bd2ad46b3f50b35b518d5daf93';
const sha = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
let checks = 0;
const failures = [];
const names = [];
function check(name, condition, detail) {
  checks++;
  names.push(name);
  if (!condition) failures.push({ name, detail: detail === undefined ? null : detail });
}
function eq(name, actual, expected) { check(name, JSON.stringify(actual) === JSON.stringify(expected), { actual, expected }); }
function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}()`);
  if (start < 0) throw new Error(`missing function ${name}`);
  const end = source.indexOf('\n}', start);
  if (end < 0) throw new Error(`unterminated function ${name}`);
  return source.slice(start, end + 2);
}

const runnerSrc = fs.readFileSync(RUNNER, 'utf8');
const prepareSrc = fs.readFileSync(PREPARE, 'utf8');
check('runner has --ready-file option', runnerSrc.includes("'ready-file'"));
check('runner has --source option', runnerSrc.includes("source: { type: 'string', default: DEFAULT_SOURCE }"));
check('runner reports source hash', runnerSrc.includes('source_flow_sha256'));
check('runner passes source to builder', runnerSrc.includes('source: sourceFlow'));
check('runner telemetry requires retain=false', runnerSrc.includes('m.retain === false'));
check('runner accepts telemetry timeSync true', runnerSrc.includes('m.json.timeSync === true'));
check('runner records expected no_time_sync', runnerSrc.includes('expected_no_time_sync'));
check('runner marks no resend', runnerSrc.includes('resend_attempted: false'));
eq('runner has one triggerFeed call', runnerSrc.split('await triggerFeed()').length - 1, 1);
check('prepare has optional yield flag', prepareSrc.includes("'simulation-yield-ms'"));
check('prepare has clock diagnostics flag', prepareSrc.includes("'clock-diagnostics'"));
check('prepare defaults yield to zero', prepareSrc.includes("default: '0'"));
check('prepare restricts yield', prepareSrc.includes('[0, 10].includes(simulationYieldMs)'));
check('prepare inserts at loop end', prepareSrc.includes('updateIndicators();\\n}'));
check('prepare has exact delay', prepareSrc.includes('delay(10)'));
eq('production main pin', sha(path.join(ROOT, 'firmware', 'pet_feeder_esp32', 'src', 'main.cpp')), MAIN_PIN);
eq('production v2 sketch pin', sha(path.join(ROOT, 'simulation', 'wokwi_v2', 'sketch.ino')), SKETCH_PIN);
eq('week2 pin', sha(path.join(ROOT, 'simulation', 'wokwi_week2', 'sketch.ino')), WEEK2_PIN);
check('prepare does not change ttl policy text', !prepareSrc.includes('ttlMs') && !prepareSrc.includes('clock skew'));

const readFn = extractFunction(runnerSrc, 'readReadyMarker');
const latestFn = extractFunction(runnerSrc, 'latestLiveTelemetry');
const factory = new Function('readyFile', 'startedAt', 'fs', 'observerMessages', 'TESTBED', `${readFn}\n${latestFn}\nreturn {readReadyMarker, latestLiveTelemetry};`);
const TESTBED = 'iotmypet27/testbed/feederT1';
const now = Date.now();
const stageStart = new Date(now - 60000).toISOString();
const markerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mypet-ready-test-'));
const marker = path.join(markerDir, 'ready.json');
function writeMarker(value) { fs.writeFileSync(marker, JSON.stringify(value)); }
function telemetry(overrides = {}) {
  return Object.assign({ topic: `${TESTBED}/telemetry`, retain: false, at_utc: new Date(now).toISOString(), json: { timeSync: false, sensorValid: true, state: 'IDLE', levelPct: 50 } }, overrides);
}
function probe(messages) { return factory(marker, stageStart, fs, messages, TESTBED); }
try {
  writeMarker({ ntpSynced: true, observedAtUtc: new Date(now - 1000).toISOString(), source: 'test' });
  let api = probe([telemetry()]);
  check('fresh marker + fresh telemetry accepted', Boolean(api.latestLiveTelemetry()));
  check('fresh marker exposes observed time', api.readReadyMarker().observedAtUtc !== undefined);
  api = probe([telemetry({ at_utc: new Date(now - 5000).toISOString() })]);
  check('telemetry older than marker rejected', !api.latestLiveTelemetry());
  api = probe([telemetry({ retain: true })]);
  check('retained telemetry rejected', !api.latestLiveTelemetry());
  api = probe([telemetry({ json: { timeSync: false, sensorValid: true, state: 'FEEDING', levelPct: 50 } })]);
  check('FEEDING telemetry rejected', !api.latestLiveTelemetry());
  api = probe([telemetry({ json: { timeSync: false, sensorValid: true, state: 'IDLE', levelPct: 5 } })]);
  check('low-level telemetry rejected', !api.latestLiveTelemetry());
  writeMarker({ ntpSynced: false, observedAtUtc: new Date(now - 1000).toISOString() });
  api = probe([telemetry()]);
  check('ntpSynced false marker rejected', !api.readReadyMarker() && !api.latestLiveTelemetry());
  writeMarker({ ntpSynced: true, observedAtUtc: new Date(now - 20 * 60000).toISOString() });
  api = probe([telemetry()]);
  check('marker older than 10 min rejected', !api.readReadyMarker());
  writeMarker({ ntpSynced: true, observedAtUtc: new Date(Date.parse(stageStart) - 10000).toISOString() });
  api = probe([telemetry()]);
  check('marker before stage start rejected', !api.readReadyMarker());
  fs.rmSync(marker, { force: true });
  api = probe([telemetry({ json: { timeSync: true, sensorValid: true, state: 'IDLE', levelPct: 50 } })]);
  check('real telemetry timeSync accepted without marker', Boolean(api.latestLiveTelemetry()));
  api = probe([telemetry()]);
  check('missing marker and missing timeSync rejected', !api.latestLiveTelemetry());
} finally {
  fs.rmSync(markerDir, { recursive: true, force: true });
}

const yieldDirs = [];
try {
  function dryRun(extra) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mypet-yield-test-'));
    yieldDirs.push(dir);
    const args = [PREPARE, '--host', 'localhost', '--port', '8883', '--skip-build', '--out', dir, ...extra];
    execFileSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
    const ready = JSON.parse(fs.readFileSync(path.join(dir, 'PATCH_READY.json'), 'utf8'));
    const main = fs.readFileSync(path.join(dir, 'src', 'main.cpp'), 'utf8');
    return { dir, ready, main, delayCount: (main.match(/delay\(10\);/g) || []).length, diagCount: (main.match(/CLOCK_DIAG/g) || []).length, hasTail: main.includes('updateIndicators();\n  // STAGE-ONLY WOKWI YIELD') };
  }
  const zero = dryRun([]);
  eq('yield default manifest', zero.ready.simulation_yield_ms, 0);
  eq('yield default not applied', zero.ready.loop_end_yield_applied, false);
  eq('yield default has no delay', zero.delayCount, 0);
  eq('yield default has no clock diag', zero.diagCount, 0);
  const ten = dryRun(['--simulation-yield-ms', '10']);
  eq('yield 10 manifest', ten.ready.simulation_yield_ms, 10);
  eq('yield 10 applied', ten.ready.loop_end_yield_applied, true);
  eq('yield 10 has one delay', ten.delayCount, 1);
  check('yield 10 at loop end', ten.hasTail && ten.main.trimEnd().endsWith('}'));
  check('yield 10 manifest detail', ten.ready.stage_only_delta_detail.max_loop_overhead_ms === 10 && ten.ready.stage_only_delta_detail.servo_close_path_changed === false);
  const clock = dryRun(['--clock-diagnostics']);
  eq('clock diagnostics manifest', clock.ready.clock_diagnostics, true);
  eq('clock diagnostics one line', clock.diagCount, 1);
  eq('clock diagnostics no delay', clock.delayCount, 0);
  check('clock diagnostics before handleCommand', clock.main.includes('CLOCK_DIAG') && clock.main.indexOf('CLOCK_DIAG') < clock.main.indexOf('controller.handleCommand'));
  check('clock diagnostics no guard change', clock.main.includes('parsed.issuedAt, parsed.ttlMs, timeSynced'));
  const both = dryRun(['--simulation-yield-ms', '10', '--clock-diagnostics']);
  eq('yield+clock delay', both.delayCount, 1);
  eq('yield+clock diagnostic', both.diagCount, 1);
  const bad = spawnSync(process.execPath, [PREPARE, '--host', 'localhost', '--port', '8883', '--skip-build', '--simulation-yield-ms', '5'], { cwd: ROOT, encoding: 'utf8' });
  check('yield 5 rejected', bad.status !== 0 && String(bad.stderr).includes('must be 0 or 10'));
} finally {
  for (const dir of yieldDirs) fs.rmSync(dir, { recursive: true, force: true });
}

const out = {
  status: failures.length === 0 ? 'PASS' : 'FAIL',
  checks,
  failures,
  runner_sha256: sha(RUNNER),
  prepare_sha256: sha(PREPARE),
  production_main_sha256: sha(path.join(ROOT, 'firmware', 'pet_feeder_esp32', 'src', 'main.cpp')),
  production_v2_sha256: sha(path.join(ROOT, 'simulation', 'wokwi_v2', 'sketch.ino')),
  tests: names,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
process.stdout.write(JSON.stringify({ status: out.status, checks, failures: failures.length, output: OUT }, null, 2) + '\n');
process.exitCode = failures.length === 0 ? 0 : 1;
