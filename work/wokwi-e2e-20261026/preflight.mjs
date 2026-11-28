#!/usr/bin/env node
/** Read-only broker/auth preflight. Reads credentials internally; never prints
 * a password and never publishes. */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import {
  DEFAULT_CA,
  DEFAULT_CREDENTIALS,
  loadMqtt,
  readCredentials,
  requireAccount,
  sha256File,
  uniqueSuffix,
} from './lib/common.mjs';

const { values } = parseArgs({
  options: {
    host: { type: 'string', default: process.env.MQTT_HOST || 'localhost' },
    port: { type: 'string', default: process.env.MQTT_PORT || '8883' },
    ca: { type: 'string', default: DEFAULT_CA },
    credentials: { type: 'string', default: DEFAULT_CREDENTIALS },
  },
});
const host = values.host;
const port = Number(values.port);
const ca = fs.readFileSync(path.resolve(values.ca));
const creds = readCredentials(values.credentials);
const mqtt = loadMqtt();
const suffix = uniqueSuffix();

const accounts = [
  { name: 'testcmd', topic: 'iotmypet27/testbed/feederT1/telemetry' },
  { name: 'observer', topic: 'iotmypet27/#' },
  { name: 'feedertest', topic: 'iotmypet27/testbed/feederT1/cmd' },
];

function one(account) {
  return new Promise((resolve) => {
    const password = requireAccount(creds, account.name);
    const client = mqtt.connect({
      host, port, protocol: 'mqtts', ca, servername: host,
      username: account.name, password,
      clientId: `mypet-preflight-${account.name}-${suffix}`,
      clean: true, connectTimeout: 10000, reconnectPeriod: 0, rejectUnauthorized: true,
    });
    const finish = (result) => {
      try { client.end(true); } catch {}
      resolve(result);
    };
    const timer = setTimeout(() => finish({ name: account.name, ok: false, error: 'timeout' }), 15000);
    client.once('error', (error) => { clearTimeout(timer); finish({ name: account.name, ok: false, error: error.message }); });
    client.once('connect', () => {
      client.subscribe(account.topic, { qos: 0 }, (error, granted) => {
        clearTimeout(timer);
        finish({ name: account.name, ok: !error && Array.isArray(granted) && granted.length > 0, topic: account.topic, error: error?.message || null });
      });
    });
  });
}

const results = [];
for (const account of accounts) results.push(await one(account));
const ok = results.every((result) => result.ok);
process.stdout.write(JSON.stringify({
  status: ok ? 'PASS' : 'FAIL',
  broker: { host, port, tls: true, ca_sha256: sha256File(path.resolve(values.ca)) },
  accounts: results,
  published: false,
}, null, 2) + '\n');
process.exitCode = ok ? 0 : 1;
