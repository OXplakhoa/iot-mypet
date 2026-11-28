/**
 * Isolated persistence adapter for MyPet history tests (S2).
 *
 * Scope: file-backed SQLite via Node's built-in node:sqlite. No network,
 * no Node-RED, no MQTT, no firmware. The ACK callback is a harness sink only.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = path.join(HERE, 'schema.sql');
const QUERIES_PATH = path.join(HERE, 'queries.sql');

export const SCHEMA_VERSION = 1;
export const NO_FOOD_FLOOR_G = 2.0; // experimental, pending M11
export const MAX_FOOD_G = 300;      // experimental upper bound, not portion control

const TERMINAL_CONFLICT = new Set([
  'completed', 'rejected',
  'completed_after_timeout', 'rejected_after_timeout',
]);
// resolved_unknown is terminal for pruning but can still receive a late ACK,
// exactly as fn-ack permits.
const MASS_STATUSES = new Set([
  'ok', 'unstable', 'no_bowl', 'overload_suspected', 'uncalibrated',
  'sensor_fault', 'interference_suspected',
]);
const ACCESS_VERIFIED = new Set(['supervised', 'access_controlled']);
const REQUEST_ID_RE = /^[A-Za-z0-9._:-]{1,47}$/;

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function finiteOrNull(value) {
  return isFiniteNumber(value) ? value : null;
}

function assertInteger(name, value) {
  if (!Number.isSafeInteger(value)) {
    throw new TypeError(`${name} must be a safe integer (epoch ms UTC)`);
  }
}

function assertRequestId(value) {
  if (typeof value !== 'string' || !REQUEST_ID_RE.test(value)) {
    throw new TypeError('requestId must match [A-Za-z0-9._:-]{1,47}');
  }
}

function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch { /* preserve original error */ }
    throw error;
  }
}

/**
 * Pure mass policy from reviewed plan §4.3. Missing/unknown access evidence
 * never becomes verified mass. The floor is experimental.
 */
export function computeMass(mass, accessMode) {
  if (mass === undefined || mass === null) {
    return { dispensedG: null, massStatus: 'not_reported', netDeltaG: null };
  }
  if (typeof mass !== 'object' || Array.isArray(mass)) {
    return { dispensedG: null, massStatus: 'invalid_mass_input', netDeltaG: null };
  }

  const netRaw = mass.netDeltaG;
  if (netRaw !== undefined && netRaw !== null && !isFiniteNumber(netRaw)) {
    return { dispensedG: null, massStatus: 'invalid_mass_input', netDeltaG: null };
  }
  const netDeltaG = finiteOrNull(netRaw);
  const status = mass.status;

  if (typeof status !== 'string' || !MASS_STATUSES.has(status)) {
    return { dispensedG: null, massStatus: 'invalid_mass_input', netDeltaG };
  }
  if (status !== 'ok') {
    return { dispensedG: null, massStatus: status, netDeltaG };
  }
  if (netDeltaG === null) {
    return { dispensedG: null, massStatus: 'no_food_suspected', netDeltaG };
  }
  if (netDeltaG < -2) {
    return { dispensedG: null, massStatus: 'interference_suspected', netDeltaG };
  }
  if (!ACCESS_VERIFIED.has(accessMode)) {
    return { dispensedG: null, massStatus: 'unverified_access', netDeltaG };
  }
  if (netDeltaG < NO_FOOD_FLOOR_G) {
    return { dispensedG: null, massStatus: 'no_food_suspected', netDeltaG };
  }
  if (netDeltaG > 200) {
    return { dispensedG: null, massStatus: 'invalid_mass_input', netDeltaG };
  }
  return { dispensedG: netDeltaG, massStatus: 'ok', netDeltaG };
}

/**
 * S01-N1 corrected predicate. The reviewed plan's lower bound `empty - 100`
 * cannot see a missing bowl lighter than 100 g; this adds a positive floor.
 */
export function isBowlPresent(grossG, emptyBowlG) {
  if (!isFiniteNumber(grossG) || !isFiniteNumber(emptyBowlG) || emptyBowlG <= 0) {
    return false;
  }
  const lower = Math.max(emptyBowlG - 100, emptyBowlG / 2);
  return grossG >= lower && grossG <= emptyBowlG + MAX_FOOD_G;
}

/** Kept only to demonstrate the S01-N1 defect in a test. */
export function isBowlPresentLegacy(grossG, emptyBowlG) {
  if (!isFiniteNumber(grossG) || !isFiniteNumber(emptyBowlG) || emptyBowlG <= 0) {
    return false;
  }
  return grossG >= emptyBowlG - 100 && grossG <= emptyBowlG + MAX_FOOD_G;
}

/** Bowl-subtracted display value. Never a firmware claim. */
export function deriveFoodMass(grossG, emptyBowlG, bowlPresent) {
  if (!bowlPresent) return null;
  if (!isFiniteNumber(grossG) || !isFiniteNumber(emptyBowlG)) return null;
  return grossG - emptyBowlG;
}

export function presentTelemetry({ retain = false, payload = null } = {}) {
  return {
    fresh: retain !== true,
    source: retain === true ? 'retained' : 'live',
    lastKnown: retain === true,
    deviceEvidence: retain !== true,
    payload,
  };
}

const sleepDefault = () => new Promise((resolve) => setTimeout(resolve, 5000));

export function isRetryableDbError(error) {
  const code = error && typeof error.code === 'string' ? error.code : '';
  const message = error && typeof error.message === 'string' ? error.message : '';
  return code.startsWith('ERR_SQLITE')
    || /SQLITE|readonly|database is locked|injected fault/i.test(message);
}

export async function withDbRetry(fn, {
  maxAttempts = 3,
  sleep = sleepDefault,
  onAttempt = null,
  shouldRetry = null,
} = {}) {
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new TypeError('maxAttempts must be >= 1');
  }
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;
      if (onAttempt) onAttempt(attempt, error);
      if (shouldRetry && !shouldRetry(error)) throw error;
      if (attempt < maxAttempts) await sleep(attempt);
    }
  }
  throw lastError;
}

const SQL = {
  insertCommandPending: `INSERT OR IGNORE INTO commands
    (request_id, source, status, ttl_ms, created_at_utc)
    VALUES (?, ?, 'pending', ?, ?)`,
  insertCommandAccepted: `INSERT OR IGNORE INTO commands
    (request_id, source, status, ttl_ms, created_at_utc, accepted_at_utc, note)
    VALUES (?, ?, 'accepted', ?, ?, ?, 'created_at_fallback')`,
  acceptPending: `UPDATE commands SET status='accepted', accepted_at_utc=?
    WHERE request_id=? AND status='pending'`,
  terminalCommand: `UPDATE commands SET status=?, ended_at_utc=?, note=?
    WHERE request_id=? AND status IN ('pending','accepted','timeout','resolved_unknown')`,
  timeoutCommand: `UPDATE commands SET status='timeout', ended_at_utc=?,
    note='ttl+grace elapsed'
    WHERE request_id=? AND status IN ('pending','accepted')`,
  resolveCommand: `UPDATE commands SET status='resolved_unknown', ended_at_utc=?
    WHERE request_id=? AND status='timeout'`,
  fallbackCommand: `INSERT OR IGNORE INTO commands
    (request_id, source, status, created_at_utc, ended_at_utc, note)
    VALUES (?, ?, ?, ?, ?, 'command_row_missing')`,
  insertAcceptedCycle: `INSERT OR IGNORE INTO cycles
    (request_id, source, status, accepted_at_utc, accepted_time_source, recorded_at_utc)
    VALUES (?, ?, 'accepted', ?, 'receipt', ?)`,
  terminalCycleFromAccepted: `UPDATE cycles SET
    status=?, terminal_at_utc=?, event_at_utc=?,
    event_time_source='server_receipt', event_time_quality=?, late_ack=?,
    before_g=?, after_g=?, net_bowl_delta_g=?, dispensed_g=?, mass_status=?,
    access_mode=?, access_confirmed_by=?, cal_version=?, boot_id=?, device_time_sync=?,
    raw=?
    WHERE request_id=? AND status='accepted'`,
  terminalCycleFromUnknown: `UPDATE cycles SET
    status=?, terminal_at_utc=?, event_at_utc=?,
    event_time_source='server_receipt', event_time_quality=?, late_ack=?,
    before_g=?, after_g=?, net_bowl_delta_g=?, dispensed_g=?, mass_status=?,
    access_mode=?, access_confirmed_by=?, cal_version=?, boot_id=?, device_time_sync=?,
    raw=?
    WHERE request_id=? AND status IN ('accepted','timeout','resolved_unknown')`,
  timeoutCycle: `UPDATE cycles SET status='timeout', terminal_at_utc=?,
    event_at_utc=NULL, event_time_source='server_sweep',
    event_time_quality='unknown_outcome', late_ack=0
    WHERE request_id=? AND status='accepted'`,
  resolveCycle: `UPDATE cycles SET status='resolved_unknown'
    WHERE request_id=? AND status='timeout'`,
  fallbackCycle: `INSERT OR IGNORE INTO cycles
    (request_id, source, status, reason, accepted_at_utc, accepted_time_source,
     terminal_at_utc, event_at_utc, event_time_source, event_time_quality, late_ack,
     before_g, after_g, net_bowl_delta_g, dispensed_g, mass_status,
     access_mode, access_confirmed_by, cal_version, boot_id, device_time_sync,
     recorded_at_utc, raw)
    VALUES (?, ?, ?, ?, ?, 'fallback_terminal', ?, ?, 'server_receipt', ?, ?,
            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  sweepSelect: `SELECT request_id FROM commands
    WHERE status IN ('pending','accepted')
      AND COALESCE(accepted_at_utc, created_at_utc)
          + COALESCE(ttl_ms, 30000) + 15000 < ?
    ORDER BY request_id`,
  insertEvent: `INSERT OR IGNORE INTO events
    (boot_id, msg_seq, event, level_pct, request_id, event_at_utc)
    VALUES (?, ?, ?, ?, ?, ?)`,
};

export class HistoryStore {
  constructor(db, { schemaPath = SCHEMA_PATH, queriesPath = QUERIES_PATH } = {}) {
    this.db = db;
    this.schemaPath = schemaPath;
    this.queries = loadQueries(queriesPath);
    this.closed = false;
  }

  static open(file, { readOnly = false, ...opts } = {}) {
    const db = readOnly
      ? new DatabaseSync(file, { readOnly: true })
      : new DatabaseSync(file);
    db.exec('PRAGMA busy_timeout = 2000');
    return new HistoryStore(db, opts);
  }

  initSchema() {
    const sql = fs.readFileSync(this.schemaPath, 'utf8');
    this.db.exec(sql);
    return this;
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.db.close();
  }

  getCommand(requestId) {
    return this.db.prepare('SELECT * FROM commands WHERE request_id=?').get(requestId);
  }

  getCycle(requestId) {
    return this.db.prepare('SELECT * FROM cycles WHERE request_id=?').get(requestId);
  }

  getCounts() {
    return this.db.prepare(`SELECT
      (SELECT COUNT(*) FROM commands) AS commands,
      (SELECT COUNT(*) FROM cycles) AS cycles,
      (SELECT COUNT(*) FROM events) AS events,
      (SELECT COUNT(*) FROM schema_version) AS schema_versions`).get();
  }

  createCommand({ requestId, source = 'manual', ttlMs = 30000, atUtc }) {
    assertRequestId(requestId);
    assertInteger('atUtc', atUtc);
    this.db.prepare(SQL.insertCommandPending).run(requestId, source, ttlMs, atUtc);
    return this.getCommand(requestId);
  }

  acceptCommand({ requestId, source = 'manual', ttlMs = 30000, atUtc, faultAfter = null }) {
    assertRequestId(requestId);
    assertInteger('atUtc', atUtc);
    const command = this.getCommand(requestId);
    if (command && command.status !== 'pending') {
      return { applied: false, reason: 'not_pending', status: command.status };
    }
    tx(this.db, () => {
      this.db.prepare(SQL.insertCommandAccepted)
        .run(requestId, source, ttlMs, atUtc, atUtc);
      this.db.prepare(SQL.acceptPending).run(atUtc, requestId);
      if (faultAfter === 'commands') {
        throw new Error('injected fault after commands');
      }
      this.db.prepare(SQL.insertAcceptedCycle).run(requestId, source, atUtc, atUtc);
    });
    return { applied: true, status: 'accepted' };
  }

  /**
   * Terminal ACK. `status` is completed|rejected. The caller is the ACK sink;
   * this method never retries the command, only (optionally) the DB write.
   */
  onTerminal({
    requestId, status, reason = null, atUtc, eventAtUtc = atUtc,
    mass = null, accessMode = null, duplicate = false, faultAfter = null,
  }) {
    assertRequestId(requestId);
    assertInteger('atUtc', atUtc);
    assertInteger('eventAtUtc', eventAtUtc);
    if (status !== 'completed' && status !== 'rejected') {
      throw new TypeError('terminal status must be completed or rejected');
    }
    if (duplicate === true && status === 'rejected') {
      return { applied: false, reason: 'duplicate_rejected' };
    }

    const command = this.getCommand(requestId);
    if (command && TERMINAL_CONFLICT.has(command.status)) {
      return { applied: false, reason: 'terminal_conflict', status: command.status };
    }
    const cycle = this.getCycle(requestId);
    if (cycle && TERMINAL_CONFLICT.has(cycle.status)) {
      return { applied: false, reason: 'cycle_conflict', status: cycle.status };
    }

    const late = Boolean(command && (command.status === 'timeout'
      || command.status === 'resolved_unknown'));
    const target = late ? `${status}_after_timeout` : status;
    const policy = status === 'completed'
      ? computeMass(mass, accessMode)
      : { dispensedG: null, massStatus: null, netDeltaG: null };
    const beforeG = finiteOrNull(mass?.beforeG);
    const afterG = finiteOrNull(mass?.afterG);
    const netBowlDeltaG = policy.netDeltaG;
    const quality = late ? 'receipt_late_approx' : 'receipt_exact';
    const lateAck = late ? 1 : 0;
    const calVersion = Number.isInteger(mass?.calVersion) ? mass.calVersion : null;
    const bootId = typeof mass?.bootId === 'string' ? mass.bootId : null;
    const deviceTimeSync = mass?.timeSync === true ? 1 : mass?.timeSync === false ? 0 : null;
    const raw = mass == null ? null : JSON.stringify(mass).slice(0, 2048);
    const source = command?.source ?? 'manual';

    tx(this.db, () => {
      if (command) {
        this.db.prepare(SQL.terminalCommand).run(target, atUtc, null, requestId);
      } else {
        this.db.prepare(SQL.fallbackCommand).run(requestId, source, target, eventAtUtc, atUtc);
      }
      if (faultAfter === 'commands') {
        throw new Error('injected fault after commands');
      }

      const update = late ? SQL.terminalCycleFromUnknown : SQL.terminalCycleFromAccepted;
      const result = this.db.prepare(update).run(
        target, atUtc, eventAtUtc, quality, lateAck,
        beforeG, afterG, netBowlDeltaG, policy.dispensedG, policy.massStatus,
        accessMode, mass?.confirmedBy ?? null, calVersion, bootId, deviceTimeSync, raw,
        requestId,
      );
      if (result.changes === 0) {
        if (cycle) throw new Error('cycle state conflict');
        this.db.prepare(SQL.fallbackCycle).run(
          requestId, source, target, reason, eventAtUtc,
          atUtc, eventAtUtc, quality, lateAck,
          beforeG, afterG, netBowlDeltaG, policy.dispensedG, policy.massStatus,
          accessMode, mass?.confirmedBy ?? null, calVersion, bootId, deviceTimeSync,
          atUtc, raw,
        );
      }
    });

    return { applied: true, status: target, late, dispensedG: policy.dispensedG };
  }

  async handleAck(payload, { onObserved = null, retry = {}, faultAfter = null } = {}) {
    if (typeof onObserved === 'function') onObserved(payload);
    return withDbRetry(
      () => this.onTerminal({ ...payload, faultAfter }),
      { maxAttempts: 3, shouldRetry: isRetryableDbError, ...retry },
    );
  }

  sweepTimeouts(nowUtc) {
    assertInteger('nowUtc', nowUtc);
    const rows = this.db.prepare(SQL.sweepSelect).all(nowUtc);
    if (rows.length === 0) return [];
    const ids = [];
    tx(this.db, () => {
      for (const row of rows) {
        const command = this.db.prepare(SQL.timeoutCommand).run(nowUtc, row.request_id);
        if (command.changes > 0) {
          this.db.prepare(SQL.timeoutCycle).run(nowUtc, row.request_id);
          ids.push(row.request_id);
        }
      }
    });
    return ids;
  }

  resolveUnknown({ requestId, atUtc }) {
    assertRequestId(requestId);
    assertInteger('atUtc', atUtc);
    const command = this.getCommand(requestId);
    if (!command || command.status !== 'timeout') {
      return { applied: false, reason: 'not_timeout', status: command?.status ?? null };
    }
    tx(this.db, () => {
      this.db.prepare(SQL.resolveCommand).run(atUtc, requestId);
      this.db.prepare(SQL.resolveCycle).run(requestId);
    });
    return { applied: true, status: 'resolved_unknown' };
  }

  recordEvent({ bootId = null, msgSeq = null, event, levelPct = null, requestId = null, atUtc }) {
    assertInteger('atUtc', atUtc);
    if (typeof event !== 'string' || event.length === 0) {
      throw new TypeError('event must be a non-empty string');
    }
    if (bootId !== null && typeof bootId !== 'string') {
      throw new TypeError('bootId must be a string or null');
    }
    if (msgSeq !== null && !Number.isSafeInteger(msgSeq)) {
      throw new TypeError('msgSeq must be a safe integer or null');
    }
    const result = this.db.prepare(SQL.insertEvent).run(
      bootId, msgSeq, event, finiteOrNull(levelPct), requestId, atUtc,
    );
    return { inserted: result.changes === 1, displayOnly: bootId === null };
  }

  hourly(startUtc, endUtc) {
    assertRange(startUtc, endUtc);
    return this.db.prepare(this.queries.hourly).all(startUtc, endUtc);
  }

  daily(startUtc, endUtc) {
    assertRange(startUtc, endUtc);
    return this.db.prepare(this.queries.daily).all(startUtc, endUtc);
  }

  unknownStatusCounts(startUtc, endUtc) {
    assertRange(startUtc, endUtc);
    return this.db.prepare(this.queries.unknown_status_counts).all(startUtc, endUtc);
  }

  rangeStats(startUtc, endUtc) {
    assertRange(startUtc, endUtc);
    return this.db.prepare(this.queries.range_stats).get(startUtc, endUtc);
  }
}

function assertRange(startUtc, endUtc) {
  assertInteger('startUtc', startUtc);
  assertInteger('endUtc', endUtc);
  if (endUtc <= startUtc) throw new RangeError('endUtc must be greater than startUtc');
}

function loadQueries(file) {
  const text = fs.readFileSync(file, 'utf8');
  const queries = {};
  const re = /--\s*name:\s*([a-z_]+)\s*\n([\s\S]*?);/g;
  let match;
  while ((match = re.exec(text)) !== null) {
    queries[match[1]] = match[2].trim();
  }
  for (const name of ['hourly', 'daily', 'unknown_status_counts', 'range_stats']) {
    if (!queries[name]) throw new Error(`missing query: ${name}`);
  }
  return queries;
}
