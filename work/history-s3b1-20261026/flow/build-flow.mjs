import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

const SQL = {
  'begin': 'BEGIN IMMEDIATE',
  'commit': 'COMMIT',
  'rollback': 'ROLLBACK',
  'read-state': `SELECT c.status AS command_status, c.reason,
      c.accepted_at_utc AS command_accepted_at_utc, c.ended_at_utc,
      cy.status AS cycle_status, cy.accepted_at_utc AS cycle_accepted_at_utc,
      cy.dispensed_g, cy.mass_status, cy.net_bowl_delta_g,
      cy.event_at_utc, cy.event_time_quality, cy.late_ack, cy.accepted_time_source
    FROM commands c LEFT JOIN cycles cy ON cy.request_id = c.request_id
    WHERE c.request_id = $id`,
  'insert-command': `INSERT OR IGNORE INTO commands
      (request_id, status, reason, accepted_at_utc, ended_at_utc, created_at_utc)
    VALUES ($id, $status, $reason, $accepted, $ended, $created)`,
  'accept-command': `UPDATE commands SET status = 'accepted',
      accepted_at_utc = COALESCE(accepted_at_utc, $at)
    WHERE request_id = $id AND status IN ('pending','accepted')`,
  'insert-cycle': `INSERT OR IGNORE INTO cycles
      (request_id, status, accepted_at_utc, accepted_time_source)
    VALUES ($id, $status, $accepted, 'receipt')`,
  'complete-command': `UPDATE commands SET status = $status, reason = $reason,
      ended_at_utc = $at, accepted_at_utc = COALESCE(accepted_at_utc, $accepted)
    WHERE request_id = $id AND status IN ('accepted','pending','timeout','resolved_unknown')`,
  'complete-cycle': `UPDATE cycles SET status = $status, dispensed_g = $g, mass_status = $m,
      net_bowl_delta_g = $n, event_at_utc = $event, event_time_quality = $q, late_ack = $late
    WHERE request_id = $id AND status IN ('accepted','timeout','resolved_unknown')`,
  'fallback-cycle': `INSERT OR IGNORE INTO cycles
      (request_id, status, accepted_at_utc, dispensed_g, mass_status, net_bowl_delta_g,
       event_at_utc, event_time_quality, late_ack, accepted_time_source)
    VALUES ($id, $status, $accepted, $g, $m, $n, $event, $q, $late, 'fallback_terminal')`,
  'timeout-command': `UPDATE commands SET status = 'timeout', ended_at_utc = $at
    WHERE request_id = $id AND status IN ('pending','accepted')`,
  'timeout-cycle': `UPDATE cycles SET status = 'timeout', event_at_utc = NULL,
      event_time_quality = 'unknown_outcome', late_ack = 0
    WHERE request_id = $id AND status = 'accepted'`,
  'resolve-command': `UPDATE commands SET status = 'resolved_unknown', ended_at_utc = $at
    WHERE request_id = $id AND status = 'timeout'`,
  'resolve-cycle': `UPDATE cycles SET status = 'resolved_unknown'
    WHERE request_id = $id AND status = 'timeout'`,
  'fail': 'INSERT INTO missing_table(x) VALUES($x)',
  'hourly': `SELECT strftime('%Y-%m-%d %H', CAST(event_at_utc / 1000 AS INTEGER) + 25200, 'unixepoch') AS hour_local,
      COUNT(*) AS terminal_rows,
      SUM(CASE WHEN status IN ('completed','completed_after_timeout') THEN 1 ELSE 0 END) AS completed,
      SUM(CASE WHEN dispensed_g IS NOT NULL THEN 1 ELSE 0 END) AS measured,
      SUM(CASE WHEN status IN ('completed','completed_after_timeout') AND dispensed_g IS NULL THEN 1 ELSE 0 END) AS missing,
      SUM(CASE WHEN mass_status = 'unverified_access' THEN 1 ELSE 0 END) AS unverified,
      SUM(dispensed_g) AS grams_sum
    FROM cycles WHERE event_at_utc IS NOT NULL AND event_at_utc >= $start AND event_at_utc < $end
      AND event_time_quality = 'receipt_exact'
    GROUP BY hour_local ORDER BY hour_local`,
  'daily': `SELECT strftime('%Y-%m-%d', CAST(event_at_utc / 1000 AS INTEGER) + 25200, 'unixepoch') AS day_local,
      SUM(CASE WHEN status IN ('completed','completed_after_timeout') THEN 1 ELSE 0 END) AS completed,
      SUM(CASE WHEN dispensed_g IS NOT NULL THEN 1 ELSE 0 END) AS measured,
      SUM(CASE WHEN status IN ('completed','completed_after_timeout') AND dispensed_g IS NULL THEN 1 ELSE 0 END) AS missing,
      SUM(CASE WHEN mass_status = 'unverified_access' THEN 1 ELSE 0 END) AS unverified,
      SUM(CASE WHEN late_ack = 1 THEN 1 ELSE 0 END) AS approx_time,
      SUM(dispensed_g) AS grams_sum
    FROM cycles WHERE event_at_utc IS NOT NULL AND event_at_utc >= $start AND event_at_utc < $end
    GROUP BY day_local ORDER BY day_local`,
  'range': `SELECT SUM(CASE WHEN status IN ('completed','completed_after_timeout') THEN 1 ELSE 0 END) AS completed,
      SUM(CASE WHEN dispensed_g IS NOT NULL THEN 1 ELSE 0 END) AS measured,
      SUM(CASE WHEN status IN ('completed','completed_after_timeout') AND dispensed_g IS NULL THEN 1 ELSE 0 END) AS missing,
      SUM(CASE WHEN mass_status = 'unverified_access' THEN 1 ELSE 0 END) AS unverified,
      SUM(CASE WHEN late_ack = 1 THEN 1 ELSE 0 END) AS approx_time,
      SUM(dispensed_g) AS grams_sum
    FROM cycles WHERE event_at_utc IS NOT NULL AND event_at_utc >= $start AND event_at_utc < $end`,
  'unknown': `SELECT status, COUNT(*) AS n FROM commands
    WHERE status IN ('timeout','resolved_unknown')
      AND COALESCE(ended_at_utc, created_at_utc) >= $start
      AND COALESCE(ended_at_utc, created_at_utc) < $end
    GROUP BY status ORDER BY status`,
  'request': `SELECT c.request_id, c.status AS command_status, c.reason,
      c.accepted_at_utc AS command_accepted_at_utc, c.ended_at_utc,
      cy.status AS cycle_status, cy.accepted_at_utc AS cycle_accepted_at_utc,
      cy.dispensed_g, cy.mass_status, cy.net_bowl_delta_g,
      cy.event_at_utc, cy.event_time_quality, cy.late_ack, cy.accepted_time_source
    FROM commands c LEFT JOIN cycles cy ON cy.request_id = c.request_id
    WHERE c.request_id = $id`,
  'all': `SELECT c.request_id, c.status AS command_status, c.reason,
      c.accepted_at_utc AS command_accepted_at_utc, c.ended_at_utc,
      cy.status AS cycle_status, cy.accepted_at_utc AS cycle_accepted_at_utc,
      cy.dispensed_g, cy.mass_status, cy.net_bowl_delta_g,
      cy.event_at_utc, cy.event_time_quality, cy.late_ack, cy.accepted_time_source
    FROM commands c LEFT JOIN cycles cy ON cy.request_id = c.request_id
    ORDER BY c.request_id`,
  'counts': `SELECT (SELECT COUNT(*) FROM commands) AS commands,
      (SELECT COUNT(*) FROM cycles) AS cycles`,
  'schema': `SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`,
};

const order = Object.keys(SQL);
const flow = [
  { id: 'tab1', type: 'tab', label: 'MyPet S3B isolated history integration' },
  { id: 'db1', type: 'sqlitedb', z: 'tab1', name: 's3b-db', db: '__MYPET_DB__', mode: 'RWC' },
  {
    id: 'writer', type: 'mypet-history-writer', z: 'tab1', name: 'history writer', x: 120, y: 120,
    queueCapacity: 2, maxAttempts: 3, backoffMs: 20, allowTestHooks: true,
    outputs: 2, wires: [['router'], ['sink']],
  },
  {
    id: 'sink', type: 'mypet-test-sink', z: 'tab1', name: 'assertion sink', x: 520, y: 120, wires: [[]],
  },
  {
    id: 'router', type: 'mypet-sql-router', z: 'tab1', name: 'sql router', x: 320, y: 220,
    order, outputs: order.length, wires: order.map((key) => [`sql-${key}`]),
  },
  {
    id: 'catch', type: 'catch', z: 'tab1', name: 'actual core Catch', x: 120, y: 320,
    scope: order.map((key) => `sql-${key}`), uncaught: false,
    wires: [['writer']],
  },
  ...order.map((key) => ({
    id: `sql-${key}`, type: 'sqlite', z: 'tab1', name: `sql ${key}`, x: 320 + (order.indexOf(key) % 5) * 160, y: 320 + Math.floor(order.indexOf(key) / 5) * 120,
    mydb: 'db1', sqlquery: 'prepared', sql: SQL[key], wires: [['writer']],
  })),
];

fs.writeFileSync(path.join(HERE, 'test-flow.json'), `${JSON.stringify(flow, null, 2)}\n`);
process.stdout.write(`wrote flow/test-flow.json with ${order.length} SQL nodes\n`);
