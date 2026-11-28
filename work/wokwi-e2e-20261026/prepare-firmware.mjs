#!/usr/bin/env node
/**
 * Build a private, temporary Wokwi project from the production firmware.
 *
 * The production tree is read-only input: main.cpp/platformio.ini are copied,
 * the topic block is made macro-driven in the copy, and a private header injects
 * the testbed host/port/user/password. The password is never passed on argv or
 * written to logs; the build tree is mode 0700 outside the repository.
 *
 * wokwi.toml deliberately omits [wokwi].elf. Control found that uploading the
 * debug ELF makes both Wokwi CLI 0.27.1 and 0.29.1 hang before simulation.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { parseArgs } from 'node:util';
import {
  DEFAULT_CA,
  DEFAULT_CREDENTIALS,
  WORKSPACE,
  ensurePrivateDir,
  readCredentials,
  redact,
  requireAccount,
  sha256File,
  uniqueSuffix,
  writePrivate,
} from './lib/common.mjs';

const { values } = parseArgs({
  options: {
    host: { type: 'string', default: process.env.MQTT_HOST || 'localhost' },
    port: { type: 'string', default: process.env.MQTT_PORT || '8883' },
    ca: { type: 'string', default: DEFAULT_CA },
    credentials: { type: 'string', default: DEFAULT_CREDENTIALS },
    source: { type: 'string', default: path.join(WORKSPACE, 'firmware', 'pet_feeder_esp32') },
    out: { type: 'string' },
    pio: { type: 'string', default: process.env.PIO || path.join(os.homedir(), 'Library', 'Python', '3.14', 'bin', 'pio') },
    'skip-build': { type: 'boolean', default: false },
    'simulation-yield-ms': { type: 'string', default: '0' },
    'clock-diagnostics': { type: 'boolean', default: false },
  },
});

const source = path.resolve(values.source);
const host = values.host;
const port = Number(values.port);
const simulationYieldMs = Number(values['simulation-yield-ms']);
if (![0, 10].includes(simulationYieldMs)) throw new Error('--simulation-yield-ms must be 0 or 10');
const clockDiagnostics = values['clock-diagnostics'] === true;
const outDir = path.resolve(values.out || path.join(os.homedir(), 'Library', 'Caches', 'iot-mypet', 'wokwi-e2e-build', `feeder-${uniqueSuffix()}`));
const relativeToRepo = path.relative(WORKSPACE, outDir);
if (relativeToRepo && !relativeToRepo.startsWith('..') && !path.isAbsolute(relativeToRepo)) {
  throw new Error('refusing to place private firmware build inside the repository');
}
ensurePrivateDir(outDir);

const creds = readCredentials(values.credentials);
const password = requireAccount(creds, 'feedertest');
const secrets = [password];
const mainSource = path.join(source, 'src', 'main.cpp');
const platformioSource = path.join(source, 'platformio.ini');
const sourceMainShaBefore = sha256File(mainSource);
const sourcePlatformioShaBefore = sha256File(platformioSource);

fs.mkdirSync(path.join(outDir, 'src'), { recursive: true, mode: 0o700 });
for (const file of ['main.cpp', 'feed_controller.h', 'cmd_parser.h', 'mqtt_outbox.h', 'net_retry.h']) {
  fs.copyFileSync(path.join(source, 'src', file), path.join(outDir, 'src', file));
  fs.chmodSync(path.join(outDir, 'src', file), 0o600);
}
fs.copyFileSync(platformioSource, path.join(outDir, 'platformio.ini'));
fs.chmodSync(path.join(outDir, 'platformio.ini'), 0o600);
fs.copyFileSync(path.join(source, 'diagram.json'), path.join(outDir, 'diagram.json'));
fs.chmodSync(path.join(outDir, 'diagram.json'), 0o600);

const caPem = fs.readFileSync(path.resolve(values.ca), 'utf8').trim();
if (!caPem.includes('BEGIN CERTIFICATE')) throw new Error('CA file is not a PEM certificate');
writePrivate(path.join(outDir, 'src', 'ca_cert.h'), `#pragma once
// Stage-generated from the public MyPet CA; no private key is copied.
const char MQTT_CA_CERT[] PROGMEM = R"PEM(
${caPem}
)PEM";
`);

const clientId = `iotmypet27-feederT1-${uniqueSuffix()}`;
writePrivate(path.join(outDir, 'src', 'stage_secrets.h'), `#pragma once
// Stage-only secret header. This file must never be copied back to the repo.
#define MQTT_HOST_OVERRIDE ${JSON.stringify(host)}
#define MQTT_PORT ${port}
#define MQTT_USER_OVERRIDE "feedertest"
#define MQTT_PASS_OVERRIDE ${JSON.stringify(password)}
#define MYPET_DEVICE_ID "feederT1"
#define MYPET_TOPIC_PREFIX "iotmypet27/testbed/feederT1"
#define MYPET_MQTT_CLIENT_ID ${JSON.stringify(clientId)}
`);

let main = fs.readFileSync(path.join(outDir, 'src', 'main.cpp'), 'utf8');
const includeNeedle = '#include "ca_cert.h"  // generated locally (provision.sh fw-header); see ca_cert.h.example';
if (!main.includes(includeNeedle)) throw new Error('main.cpp include anchor not found');
main = main.replace(includeNeedle, includeNeedle + '\n#include "stage_secrets.h"');
const topicBlock = `constexpr char DEVICE_ID[] = "feeder01";

constexpr char TOPIC_TELEMETRY[] = "iotmypet27/feeder01/telemetry";
constexpr char TOPIC_EVENT[] = "iotmypet27/feeder01/event";
constexpr char TOPIC_STATUS[] = "iotmypet27/feeder01/status";
constexpr char TOPIC_CMD[] = "iotmypet27/feeder01/cmd";
constexpr char TOPIC_ACK[] = "iotmypet27/feeder01/ack";`;
const replacement = `#ifndef MYPET_DEVICE_ID
#define MYPET_DEVICE_ID "feeder01"
#endif
#ifndef MYPET_TOPIC_PREFIX
#define MYPET_TOPIC_PREFIX "iotmypet27/feeder01"
#endif
#ifndef MYPET_MQTT_CLIENT_ID
#define MYPET_MQTT_CLIENT_ID "iotmypet27-feeder01"
#endif
constexpr char DEVICE_ID[] = MYPET_DEVICE_ID;

// Compile-time concatenation keeps the reviewed topic names intact while the
// temporary stage build points at the isolated testbed tree.
constexpr char TOPIC_TELEMETRY[] = MYPET_TOPIC_PREFIX "/telemetry";
constexpr char TOPIC_EVENT[] = MYPET_TOPIC_PREFIX "/event";
constexpr char TOPIC_STATUS[] = MYPET_TOPIC_PREFIX "/status";
constexpr char TOPIC_CMD[] = MYPET_TOPIC_PREFIX "/cmd";
constexpr char TOPIC_ACK[] = MYPET_TOPIC_PREFIX "/ack";`;
if (!main.includes(topicBlock)) throw new Error('main.cpp topic block anchor not found');
main = main.replace(topicBlock, replacement);
const setIdNeedle = 'mqttClient.setId("iotmypet27-feeder01");';
if (!main.includes(setIdNeedle)) throw new Error('main.cpp client-id anchor not found');
main = main.replace(setIdNeedle, 'mqttClient.setId(MYPET_MQTT_CLIENT_ID);');
if (clockDiagnostics) {
  const handleNeedle = '  controller.handleCommand(parsed.requestId, parsed.actionOk ? "feed" : nullptr,';
  if (main.split(handleNeedle).length !== 2) throw new Error('main.cpp handle-command anchor is not unique');
  const diag = `  {\n    const int64_t diagNow = nowEpochMs();\n    const int64_t diagIssued = parsed.issuedAt.i;\n    Serial.printf("CLOCK_DIAG timeSynced=%d nowEpochMs=%lld issuedAt=%lld ageMs=%lld millis=%lu\\n",\n                  timeSynced ? 1 : 0, (long long)diagNow, (long long)diagIssued,\n                  (long long)(diagNow - diagIssued), (unsigned long)millis());\n  }\n${handleNeedle}`;
  main = main.replace(handleNeedle, diag);
}
let simulationYieldApplied = false;
if (simulationYieldMs > 0) {
  const loopEndNeedle = '  updateIndicators();\n}';
  if (main.split(loopEndNeedle).length !== 2) throw new Error('main.cpp loop-end anchor is not unique');
  main = main.replace(loopEndNeedle, '  updateIndicators();\n  // STAGE-ONLY WOKWI YIELD: 10 ms at loop end so the simulated clock yields\n  // to the simulator. This line is NOT in production firmware and is removed\n  // from the servo close deadline path (tick() already ran above).\n  delay(10);\n}');
  simulationYieldApplied = true;
}
fs.writeFileSync(path.join(outDir, 'src', 'main.cpp'), main, { mode: 0o600 });
fs.chmodSync(path.join(outDir, 'src', 'main.cpp'), 0o600);

const wokwiToml = `[wokwi]
version = 1
firmware = '.pio/build/esp32dev/firmware.bin'
`;
fs.writeFileSync(path.join(outDir, 'wokwi.toml'), wokwiToml, { mode: 0o600 });

if (values['skip-build']) {
  const patchReady = {
    status: 'PATCH_READY',
    created_at_utc: new Date().toISOString(),
    project_dir: outDir,
    source_main_sha256: sha256File(mainSource),
    source_platformio_sha256: sha256File(platformioSource),
    copied_net_retry: fs.existsSync(path.join(outDir, 'src', 'net_retry.h')),
    simulation_yield_ms: simulationYieldMs,
    loop_end_yield_applied: simulationYieldApplied,
    stage_only_delta_detail: {
      loop_end_yield_ms: simulationYieldMs,
      insertion_point: 'end of loop() after updateIndicators()',
      production_has_this_delay: false,
      max_loop_overhead_ms: simulationYieldMs,
      servo_close_path_changed: false,
    },
    clock_diagnostics: clockDiagnostics,
    clock_diagnostic_delta: clockDiagnostics ? 'Serial.printf CLOCK_DIAG before controller.handleCommand; no guard/date change' : null,
    wokwi_toml_has_elf: false,
    note: 'Dry-run only: no PlatformIO build was started.',
  };
  writePrivate(path.join(outDir, 'PATCH_READY.json'), JSON.stringify(patchReady, null, 2) + '\n');
  process.stdout.write(JSON.stringify(patchReady, null, 2) + '\n');
  process.exit(0);
}

const buildLog = path.join(outDir, 'build.log');
if (!values['skip-build']) {
  const result = await new Promise((resolve) => {
    const stream = fs.createWriteStream(buildLog, { mode: 0o600 });
    const child = spawn(values.pio, ['run', '-d', outDir, '-e', 'esp32dev'], {
      cwd: outDir,
      env: { ...process.env, PLATFORMIO_SETTING_ENABLE_TELEMETRY: 'no' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const write = (chunk) => stream.write(redact(chunk.toString(), secrets));
    child.stdout.on('data', write);
    child.stderr.on('data', write);
    const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch {} }, 240000);
    child.on('error', (error) => { clearTimeout(timer); resolve({ ok: false, error }); });
    child.on('exit', (code, signal) => { clearTimeout(timer); resolve({ ok: code === 0, code, signal }); });
  });
  if (!result.ok) {
    const tail = fs.existsSync(buildLog) ? fs.readFileSync(buildLog, 'utf8').split('\n').slice(-30).join('\n') : '';
    throw new Error(`PlatformIO build failed: ${redact(result.error?.message || `exit ${result.code} ${result.signal || ''}`, secrets)}\n${redact(tail, secrets)}`);
  }
}

const firmware = path.join(outDir, '.pio', 'build', 'esp32dev', 'firmware.bin');
const elf = path.join(outDir, '.pio', 'build', 'esp32dev', 'firmware.elf');
if (!fs.existsSync(firmware)) throw new Error(`firmware.bin missing: ${firmware}`);
const firmwareBytes = fs.readFileSync(firmware);
const firmwareText = firmwareBytes.toString('latin1');
const hasTestbedTelemetry = firmwareText.includes('iotmypet27/testbed/feederT1/telemetry');
const hasTestbedCmd = firmwareText.includes('iotmypet27/testbed/feederT1/cmd');
const hasProductionTopic = firmwareText.includes('iotmypet27/feeder01/');
const hasPassword = firmwareText.includes(password);
const hasCa = firmwareText.includes('BEGIN CERTIFICATE');
const maxTopic = 'iotmypet27/testbed/feederT1/telemetry';
if (!hasTestbedTelemetry || !hasTestbedCmd) throw new Error('testbed topic strings not found in firmware');
if (hasProductionTopic) throw new Error('production topic string found in stage firmware');
if (!hasPassword) throw new Error('expected embedded feedertest credential not found in firmware');
if (!hasCa) throw new Error('CA string not found in firmware');
if (maxTopic.length + 1 > 48) throw new Error('OUTBOX_TOPIC_LEN too small for testbed topic');
if (!fs.existsSync(elf)) throw new Error('firmware.elf missing (build should still produce it)');

const sourceMainShaAfter = sha256File(mainSource);
const sourcePlatformioShaAfter = sha256File(platformioSource);
if (sourceMainShaAfter !== sourceMainShaBefore || sourcePlatformioShaAfter !== sourcePlatformioShaBefore) {
  throw new Error('production firmware source changed during stage build');
}

const ready = {
  status: 'READY',
  created_at_utc: new Date().toISOString(),
  project_dir: outDir,
  wokwi_toml: path.join(outDir, 'wokwi.toml'),
  firmware_bin: firmware,
  firmware_bin_bytes: fs.statSync(firmware).size,
  firmware_bin_sha256: sha256File(firmware),
  firmware_elf_sha256: sha256File(elf),
  wokwi_toml_has_elf: false,
  host,
  port,
  account: 'feedertest',
  client_id: clientId,
  topics: { telemetry: `${'iotmypet27/testbed/feederT1'}/telemetry`, cmd: `${'iotmypet27/testbed/feederT1'}/cmd` },
  firmware_has_testbed_telemetry: hasTestbedTelemetry,
  firmware_has_testbed_cmd: hasTestbedCmd,
  firmware_has_production_topic: hasProductionTopic,
  firmware_has_embedded_password: hasPassword,
  firmware_has_ca: hasCa,
  outbox_topic_len: 48,
  longest_testbed_topic: maxTopic,
  longest_testbed_topic_len: maxTopic.length,
  source_main_sha256_before: sourceMainShaBefore,
  source_main_sha256_after: sourceMainShaAfter,
  source_platformio_sha256_before: sourcePlatformioShaBefore,
  source_platformio_sha256_after: sourcePlatformioShaAfter,
  source_unchanged: true,
  simulation_yield_ms: simulationYieldMs,
  loop_end_yield_applied: simulationYieldApplied,
  stage_only_delta_detail: {
    loop_end_yield_ms: simulationYieldMs,
    insertion_point: 'end of loop() after updateIndicators()',
    production_has_this_delay: false,
    max_loop_overhead_ms: simulationYieldMs,
    servo_close_path_changed: false,
  },
  clock_diagnostics: clockDiagnostics,
  clock_diagnostic_delta: clockDiagnostics ? 'Serial.printf CLOCK_DIAG before controller.handleCommand; no guard/date change' : null,
  stage_only_deltas: [
    'testbed host/port/user/password via stage_secrets.h',
    'testbed DEVICE_ID/topic prefix/client id macros',
    ...(simulationYieldMs > 0 ? ['delay(10) at the end of loop() for Wokwi simulated-clock yield; private temp copy only, production unchanged, up to 10 ms loop overhead after tick()'] : []),
    ...(clockDiagnostics ? ['CLOCK_DIAG Serial.printf before controller.handleCommand (timeSynced, nowEpochMs, parsed.issuedAt.i, ageMs, millis); no guard/date change'] : []),
  ],
  stage_main_sha256: sha256File(path.join(outDir, 'src', 'main.cpp')),
  secret_header: path.join(outDir, 'src', 'stage_secrets.h'),
  secret_header_mode: (fs.statSync(path.join(outDir, 'src', 'stage_secrets.h')).mode & 0o777).toString(8),
  note: 'firmware.bin embeds the testbed password by design; project_dir is mode 0700 outside the repo and must be deleted after the run.',
};
writePrivate(path.join(outDir, 'BUILD_READY.json'), JSON.stringify(ready, null, 2) + '\n');
process.stdout.write(JSON.stringify(ready, null, 2) + '\n');
