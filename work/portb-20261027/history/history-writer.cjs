'use strict';

/**
 * Isolated MyPet history-writer node for the S3B test flow.
 *
 * Seam: one writer owns the whole BEGIN IMMEDIATE -> prepared writes ->
 * read-back -> COMMIT/ROLLBACK sequence. SQL is dispatched to the real
 * node-red-node-sqlite `sqlite` nodes wired in the test flow; this node never
 * opens a database or calls the sqlite3 driver directly.
 *
 * Adapted from the S2 mass policy (work/history-s2-20261025/adapter.mjs) and
 * the reviewed S0.1 contract; this is a new runtime orchestration candidate.
 */

const crypto = require('crypto');

const REQUEST_ID = /^[A-Za-z0-9._:-]{1,47}$/;
const ACTIONS = new Set(['accepted', 'completed', 'rejected', 'timeout', 'resolve', 'pending', 'query', 'telemetry', 'release']);
const TERMINAL_COMMAND = new Set(['completed', 'rejected', 'completed_after_timeout', 'rejected_after_timeout']);
const MASS_STATUSES = new Set(['ok', 'unstable', 'no_bowl', 'overload_suspected', 'uncalibrated', 'sensor_fault', 'interference_suspected']);
const ACCESS_VERIFIED = new Set(['supervised', 'access_controlled']);
const NO_FOOD_FLOOR_G = 2.0;
const MAX_FOOD_G = 300;
const MAX_REASON = 200;
const SQL_TIMEOUT_MS = 1500;
const RETRY_CODES = new Set(['SQLITE_BUSY', 'SQLITE_LOCKED']);

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}
function isSafeInteger(value) {
  return Number.isSafeInteger(value);
}
function safeError(error) {
  if (!error) return { code: 'UNKNOWN', message: 'unknown error' };
  return {
    code: typeof error.code === 'string' ? error.code : 'UNKNOWN',
    errno: isSafeInteger(error.errno) ? error.errno : null,
    message: typeof error.message === 'string' ? error.message.slice(0, 300) : String(error).slice(0, 300),
  };
}
function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function computeMass(mass, accessMode) {
  if (mass === undefined || mass === null) {
    return { dispensedG: null, massStatus: 'not_reported', netDeltaG: null };
  }
  if (!isPlainObject(mass)) {
    return { dispensedG: null, massStatus: 'invalid_mass_input', netDeltaG: null };
  }
  const netRaw = mass.netDeltaG;
  const netDeltaG = isFiniteNumber(netRaw) ? netRaw : null;
  if (typeof mass.status !== 'string' || !MASS_STATUSES.has(mass.status)) {
    return { dispensedG: null, massStatus: 'invalid_mass_input', netDeltaG };
  }
  if (mass.status !== 'ok') {
    return { dispensedG: null, massStatus: mass.status, netDeltaG };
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

function validateMassInput(mass) {
  if (mass === undefined || mass === null) return { value: null };
  if (!isPlainObject(mass)) return { error: 'MASS_NOT_OBJECT' };
  const allowed = new Set(['status', 'netDeltaG', 'beforeG', 'afterG', 'calVersion', 'confirmedBy', 'timeSync', 'bootId']);
  for (const key of Object.keys(mass)) {
    if (!allowed.has(key)) return { error: `MASS_UNEXPECTED_KEY:${key}` };
    if (mass[key] === undefined) return { error: `MASS_UNDEFINED:${key}` };
  }
  if (typeof mass.status !== 'string' || !MASS_STATUSES.has(mass.status)) {
    return { error: 'MASS_STATUS_INVALID' };
  }
  for (const key of ['netDeltaG', 'beforeG', 'afterG']) {
    if (mass[key] !== undefined && mass[key] !== null && !isFiniteNumber(mass[key])) {
      return { error: `MASS_NONFINITE:${key}` };
    }
  }
  if (mass.calVersion !== undefined && mass.calVersion !== null && !isSafeInteger(mass.calVersion)) {
    return { error: 'MASS_CALVERSION_INVALID' };
  }
  if (mass.confirmedBy !== undefined && mass.confirmedBy !== null && typeof mass.confirmedBy !== 'string') {
    return { error: 'MASS_CONFIRMEDBY_INVALID' };
  }
  if (mass.bootId !== undefined && mass.bootId !== null && typeof mass.bootId !== 'string') {
    return { error: 'MASS_BOOTID_INVALID' };
  }
  if (mass.timeSync !== undefined && mass.timeSync !== null && typeof mass.timeSync !== 'boolean') {
    return { error: 'MASS_TIMESYNC_INVALID' };
  }
  return { value: mass };
}

function validateExternal(msg, allowTestHooks) {
  if (!isPlainObject(msg)) return { error: 'MESSAGE_NOT_OBJECT' };
  if (typeof msg.requestId !== 'string' || !REQUEST_ID.test(msg.requestId)) {
    return { error: 'REQUEST_ID_INVALID' };
  }
  if (typeof msg.action !== 'string' || !ACTIONS.has(msg.action)) {
    return { error: 'ACTION_INVALID' };
  }
  const action = msg.action;
  if (!isPlainObject(msg.params)) return { error: 'PARAMS_NOT_OBJECT' };

  const params = msg.params;
  const allowedByAction = {
    accepted: ['atUtc', 'reason'],
    completed: ['atUtc', 'eventAtUtc', 'mass', 'accessMode', 'reason'],
    rejected: ['atUtc', 'reason'],
    timeout: ['atUtc'],
    resolve: ['atUtc'],
    pending: ['atUtc', 'source'],
    query: ['query', 'startUtc', 'endUtc', 'id'],
    telemetry: ['retain', 'levelPct', 'state'],
    release: ['jobId'],
  };
  const allowed = new Set(allowedByAction[action] || []);
  if (allowTestHooks && ['completed', 'rejected'].includes(action)) {
    allowed.add('testHold');
    allowed.add('failAfter');
  }
  for (const key of Object.keys(params)) {
    if (!allowed.has(key)) return { error: `UNEXPECTED_PARAM:${key}` };
    if (params[key] === undefined) return { error: `UNDEFINED_PARAM:${key}` };
  }

  if (action === 'release') {
    if (typeof params.jobId !== 'string' || params.jobId.length < 1) return { error: 'JOB_ID_INVALID' };
    return { value: { requestId: msg.requestId, action, params: clone(params) } };
  }
  if (action === 'telemetry') {
    if (typeof params.retain !== 'boolean') return { error: 'RETAIN_INVALID' };
    if (params.levelPct !== null && params.levelPct !== undefined && !isFiniteNumber(params.levelPct)) {
      return { error: 'LEVEL_NONFINITE' };
    }
    if (params.state !== undefined && typeof params.state !== 'string') return { error: 'STATE_INVALID' };
    return { value: { requestId: msg.requestId, action, params: clone(params) } };
  }
  if (action === 'query') {
    if (!['hourly', 'daily', 'range', 'range-rows', 'unknown', 'request', 'all', 'counts', 'schema'].includes(params.query)) {
      return { error: 'QUERY_INVALID' };
    }
    if (['hourly', 'daily', 'range', 'range-rows', 'unknown'].includes(params.query)) {
      if (!isSafeInteger(params.startUtc) || !isSafeInteger(params.endUtc) || params.endUtc <= params.startUtc) {
        return { error: 'QUERY_RANGE_INVALID' };
      }
    }
    if (params.query === 'request' && (typeof params.id !== 'string' || !REQUEST_ID.test(params.id))) {
      return { error: 'QUERY_ID_INVALID' };
    }
    return { value: { requestId: msg.requestId, action, params: clone(params) } };
  }

  if (!isSafeInteger(params.atUtc) || params.atUtc <= 0) return { error: 'ATUTC_INVALID' };
  if (params.eventAtUtc !== undefined && (!isSafeInteger(params.eventAtUtc) || params.eventAtUtc <= 0)) {
    return { error: 'EVENT_ATUTC_INVALID' };
  }
  if (params.reason !== undefined && params.reason !== null) {
    if (typeof params.reason !== 'string' || params.reason.length > MAX_REASON) return { error: 'REASON_INVALID' };
  }
  if (params.accessMode !== undefined && params.accessMode !== null && typeof params.accessMode !== 'string') {
    return { error: 'ACCESS_MODE_INVALID' };
  }
  if (params.source !== undefined && !['manual', 'schedule'].includes(params.source)) {
    return { error: 'SOURCE_INVALID' };
  }
  const massCheck = validateMassInput(params.mass);
  if (massCheck.error) return { error: massCheck.error };
  if (allowTestHooks && params.testHold !== undefined && !['after-begin', 'after-command'].includes(params.testHold)) {
    return { error: 'TEST_HOLD_INVALID' };
  }
  if (allowTestHooks && params.failAfter !== undefined && !['after-command'].includes(params.failAfter)) {
    return { error: 'FAIL_AFTER_INVALID' };
  }
  return { value: { requestId: msg.requestId, action, params: clone(params) } };
}

function expectedSqlKeys(key) {
  switch (key) {
    case 'begin':
    case 'commit':
    case 'rollback':
      return new Set();
    case 'read-state':
      return new Set(['$id']);
    case 'insert-command':
      return new Set(['$id', '$status', '$reason', '$accepted', '$ended', '$created', '$source']);
    case 'accept-command':
      return new Set(['$id', '$at']);
    case 'insert-cycle':
      return new Set(['$id', '$status', '$accepted']);
    case 'complete-command':
      return new Set(['$id', '$status', '$reason', '$at', '$accepted']);
    case 'complete-cycle':
      return new Set(['$id', '$status', '$g', '$m', '$n', '$event', '$q', '$late']);
    case 'fallback-cycle':
      return new Set(['$id', '$status', '$accepted', '$g', '$m', '$n', '$event', '$q', '$late']);
    case 'timeout-command':
    case 'resolve-command':
      return new Set(['$id', '$at']);
    case 'timeout-cycle':
    case 'resolve-cycle':
      return new Set(['$id']);
    case 'fail':
      return new Set(['$x']);
    case 'hourly':
    case 'daily':
    case 'range':
    case 'range-rows':
    case 'unknown':
      return new Set(['$start', '$end']);
    case 'request':
    case 'all':
    case 'counts':
    case 'schema':
      return key === 'request' ? new Set(['$id']) : new Set();
    default:
      return null;
  }
}

function validateSqlParams(key, params) {
  const expected = expectedSqlKeys(key);
  if (!expected) return { error: `UNKNOWN_SQL_KEY:${key}` };
  if (!isPlainObject(params)) return { error: `SQL_PARAMS_NOT_OBJECT:${key}` };
  for (const k of Object.keys(params)) {
    if (!expected.has(k)) return { error: `SQL_UNEXPECTED_KEY:${key}:${k}` };
    if (params[k] === undefined) return { error: `SQL_UNDEFINED:${key}:${k}` };
  }
  for (const k of expected) {
    if (!Object.prototype.hasOwnProperty.call(params, k)) return { error: `SQL_MISSING:${key}:${k}` };
  }
  const ints = new Set(['$at', '$accepted', '$ended', '$created', '$event', '$start', '$end', '$x', '$late']);
  const nums = new Set(['$g', '$n']);
  for (const [k, v] of Object.entries(params)) {
    if (ints.has(k) && v !== null && !isSafeInteger(v)) return { error: `SQL_TYPE:${key}:${k}` };
    if (nums.has(k) && v !== null && !isFiniteNumber(v)) return { error: `SQL_TYPE:${key}:${k}` };
    if (k === '$id' && typeof v !== 'string') return { error: `SQL_TYPE:${key}:${k}` };
    if (k === '$status' && typeof v !== 'string') return { error: `SQL_TYPE:${key}:${k}` };
    if (k === '$q' && v !== null && typeof v !== 'string') return { error: `SQL_TYPE:${key}:${k}` };
    if (k === '$m' && v !== null && typeof v !== 'string') return { error: `SQL_TYPE:${key}:${k}` };
    if (k === '$reason' && v !== null && typeof v !== 'string') return { error: `SQL_TYPE:${key}:${k}` };
    if (k === '$source' && v !== null && typeof v !== 'string') return { error: `SQL_TYPE:${key}:${k}` };
  }
  return { value: params };
}

module.exports = function historyWriterNode(RED) {
  function HistoryWriter(config) {
    RED.nodes.createNode(this, config);
    const node = this;
    const queueCapacity = Number.isInteger(config.queueCapacity) ? config.queueCapacity : 4;
    const maxAttempts = Number.isInteger(config.maxAttempts) ? config.maxAttempts : 3;
    const backoffMs = Number.isInteger(config.backoffMs) ? config.backoffMs : 25;
    const allowTestHooks = config.allowTestHooks === true;

    let queue = [];
    let active = null;
    let retryPending = null;
    let closing = false;
    let closeDone = null;
    let closeTimer = null;
    let stepTimer = null;

    node.resultLog = [];
    function sendResult(payload) {
      const message = Object.assign({ __mypet: { kind: 'result' } }, payload);
      node.resultLog.push(JSON.parse(JSON.stringify(message)));
      if (node.resultLog.length > 200) node.resultLog.splice(0, node.resultLog.length - 200);
      node.send([null, message]);
    }
    function emitJobResult(job, ok, extra) {
      sendResult(Object.assign({
        type: 'result',
        ok,
        requestId: job.requestId,
        jobId: job.jobId,
        action: job.action,
        attempts: job.attempts,
        trace: job.trace,
      }, extra || {}));
    }
    function clearStepTimer() {
      if (stepTimer) { clearTimeout(stepTimer); stepTimer = null; }
    }
    function maybeCloseDone() {
      if (!closing || !closeDone) return;
      if (active) return;
      const done = closeDone;
      closeDone = null;
      if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
      done();
    }

    function finishSuccess(job, result) {
      clearStepTimer();
      if (active === job) active = null;
      emitJobResult(job, true, { result: result || null, code: 'OK' });
      maybeCloseDone();
      pump();
    }

    function finishFailure(job, error, rollbackError) {
      clearStepTimer();
      if (active === job) active = null;
      emitJobResult(job, false, {
        code: error && error.code ? error.code : 'ERROR',
        error: safeError(error),
        rollbackError: rollbackError ? safeError(rollbackError) : null,
      });
      maybeCloseDone();
      pump();
    }

    function retryOrFail(job, error) {
      const code = error && error.code;
      if (!closing && RETRY_CODES.has(code) && job.attempts < maxAttempts && job.action !== 'feed') {
        emitJobResult(job, false, { type: 'retry', code, error: safeError(error) });
        job.rollbacking = false;
        job.txOpen = false;
        job.stepIndex = 0;
        job.steps = [];
        const delay = backoffMs * job.attempts;
        active = null;
        // Priority retry: put the job at the front immediately and hold the
        // pump until the bounded backoff elapses. First-attempt admission is
        // FIFO; a retrying job may overtake queued jobs for at most 3 attempts.
        queue.unshift(job);
        retryPending = job;
        setTimeout(() => {
          retryPending = null;
          if (closing) return;
          pump();
        }, delay);
        maybeCloseDone();
        return;
      }
      finishFailure(job, error);
    }

    function failJob(job, error) {
      clearStepTimer();
      if (job.rollbacking) {
        finishFailure(job, job.originalError || error, error);
        return;
      }
      if (job.txOpen) {
        job.originalError = error;
        job.rollbacking = true;
        job.steps = [{ key: 'rollback', params: {} }];
        job.stepIndex = 0;
        sendStep(job);
        return;
      }
      retryOrFail(job, error);
    }

    function sendStep(job) {
      if (!active || active !== job || job.held) return;
      const step = job.steps[job.stepIndex];
      if (!step) {
        finishSuccess(job, job.result || null);
        return;
      }
      const check = validateSqlParams(step.key, step.params || {});
      if (check.error) {
        failJob(job, { code: 'VALIDATION', message: check.error });
        return;
      }
      job.pending = { key: step.key, step };
      job.trace.push({ step: step.key, startedAt: Date.now(), params: clone(step.params || {}) });
      node.send([{
        __mypet: { kind: 'sql', jobId: job.jobId, step: step.key },
        sqlKey: step.key,
        params: step.params || {},
        _msgid: `${job.jobId}:${step.key}`,
      }, null]);
      clearStepTimer();
      stepTimer = setTimeout(() => {
        if (!active || active !== job || !job.pending) return;
        job.pending = null;
        failJob(job, { code: 'STEP_TIMEOUT', message: `no SQL response for ${step.key}` });
      }, SQL_TIMEOUT_MS);
    }

    function completeTrace(job, ok, payload, error) {
      const entry = job.trace[job.trace.length - 1];
      if (!entry) return;
      entry.endedAt = Date.now();
      entry.ok = ok;
      if (error) entry.error = safeError(error);
      if (Array.isArray(payload)) {
        entry.rows = payload.length;
        entry.firstRow = payload.length ? clone(payload[0]) : null;
      } else if (payload === null || payload === undefined) {
        entry.rows = 0;
      }
    }

    function runNext(job) {
      if (!active || active !== job || job.held || job.canceled) return;
      if (job.stepIndex >= job.steps.length) {
        if (job.queryRows !== undefined) {
          finishSuccess(job, { rows: job.queryRows });
        } else {
          finishSuccess(job, job.result || null);
        }
        return;
      }
      const step = job.steps[job.stepIndex];
      if (step.key === 'hold') {
        job.held = true;
        sendResult({ type: 'held', requestId: job.requestId, jobId: job.jobId, step: step.holdAt });
        return;
      }
      sendStep(job);
    }

    function appendPlan(job, steps) {
      // Insert after the current read/step, before an existing commit
      // placeholder. Keep a cursor so multiple appends preserve order.
      if (job.planCursor === undefined) job.planCursor = job.stepIndex + 1;
      job.steps.splice(job.planCursor, 0, ...steps);
      job.planCursor += steps.length;
    }

    function verifyAccepted(job, rows) {
      const row = rows[0];
      if (!row || row.command_status !== 'accepted' || row.cycle_status !== 'accepted') {
        throw Object.assign(new Error('accepted state read-back failed'), { code: 'STATE_CONFLICT' });
      }
      if (!Number.isSafeInteger(row.command_accepted_at_utc)
        || !Number.isSafeInteger(row.cycle_accepted_at_utc)
        || row.command_accepted_at_utc !== row.cycle_accepted_at_utc) {
        throw Object.assign(new Error('accepted time read-back failed'), { code: 'STATE_CONFLICT' });
      }
    }

    function buildTerminalPlan(job, rows) {
      const row = rows[0];
      const isLate = Boolean(row && ['timeout', 'resolved_unknown'].includes(row.command_status));
      const target = `${job.action}${isLate ? '_after_timeout' : ''}`;
      const mass = job.action === 'completed' ? computeMass(job.params.mass, job.params.accessMode) : {
        dispensedG: null, massStatus: null, netDeltaG: null,
      };
      const eventAt = job.params.eventAtUtc !== undefined ? job.params.eventAtUtc : job.params.atUtc;
      const quality = isLate ? 'receipt_late_approx' : 'receipt_exact';
      const late = isLate ? 1 : 0;
      job.target = target;
      job.mass = mass;
      job.eventAt = eventAt;
      job.quality = quality;
      job.late = late;
      job.reason = job.params.reason || null;

      if (row && TERMINAL_COMMAND.has(row.command_status)) {
        throw Object.assign(new Error(`terminal command already ${row.command_status}`), { code: 'TERMINAL_CONFLICT' });
      }
      if (row && row.cycle_status && TERMINAL_COMMAND.has(row.cycle_status)) {
        throw Object.assign(new Error(`terminal cycle already ${row.cycle_status}`), { code: 'STATE_CONFLICT' });
      }

      if (!row) {
        appendPlan(job, [
          { key: 'insert-command', params: {
            $id: job.requestId, $status: target, $reason: job.reason,
            $accepted: eventAt, $ended: job.params.atUtc, $created: eventAt,
            $source: job.params.source || null,
          } },
          { key: 'fallback-cycle', params: {
            $id: job.requestId, $status: target, $accepted: eventAt,
            $g: mass.dispensedG, $m: mass.massStatus,
            $n: mass.netDeltaG, $event: eventAt, $q: quality, $late: late,
          } },
          { key: 'read-state', params: { $id: job.requestId }, post: verifyTerminal },
          { key: 'commit', params: {} },
        ]);
        return;
      }

      appendPlan(job, [
        { key: 'complete-command', params: {
          $id: job.requestId, $status: target, $reason: job.reason, $at: job.params.atUtc,
          $accepted: eventAt,
        } },
      ]);
      if (allowTestHooks && job.params.failAfter === 'after-command') {
        appendPlan(job, [{ key: 'fail', params: { $x: 1 } }]);
      }
      appendPlan(job, [
        { key: 'complete-cycle', params: {
          $id: job.requestId, $status: target, $g: mass.dispensedG, $m: mass.massStatus,
          $n: mass.netDeltaG, $event: eventAt, $q: quality, $late: late,
        } },
        { key: 'read-state', params: { $id: job.requestId }, post: maybeFallbackCycle },
        { key: 'commit', params: {} },
      ]);
    }

    function verifyTerminal(job, rows) {
      const row = rows[0];
      if (!row || row.command_status !== job.target || row.cycle_status !== job.target) {
        throw Object.assign(new Error('terminal state read-back failed'), { code: 'STATE_CONFLICT' });
      }
      if (row.dispensed_g !== job.mass.dispensedG) {
        throw Object.assign(new Error('dispensed mass read-back mismatch'), { code: 'STATE_CONFLICT' });
      }
      if (!Number.isSafeInteger(row.command_accepted_at_utc)
        || !Number.isSafeInteger(row.cycle_accepted_at_utc)
        || row.command_accepted_at_utc !== row.cycle_accepted_at_utc) {
        throw Object.assign(new Error('terminal accepted time read-back failed'), { code: 'STATE_CONFLICT' });
      }
    }

    function maybeFallbackCycle(job, rows) {
      const row = rows[0];
      if (row && !row.cycle_status) {
        appendPlan(job, [
          { key: 'fallback-cycle', params: {
            $id: job.requestId, $status: job.target, $accepted: job.eventAt,
            $g: job.mass.dispensedG, $m: job.mass.massStatus,
            $n: job.mass.netDeltaG, $event: job.eventAt, $q: job.quality, $late: job.late,
          } },
          { key: 'read-state', params: { $id: job.requestId }, post: verifyTerminal },
        ]);
        return;
      }
      verifyTerminal(job, rows);
    }

    function verifyTimeout(job, rows) {
      const row = rows[0];
      if (!row || row.command_status !== 'timeout') {
        throw Object.assign(new Error('timeout read-back failed'), { code: 'STATE_CONFLICT' });
      }
      if (row.cycle_status) {
        if (row.cycle_status !== 'timeout' || row.event_at_utc !== null || row.event_time_quality !== 'unknown_outcome') {
          throw Object.assign(new Error('timeout cycle is not UNKNOWN'), { code: 'STATE_CONFLICT' });
        }
        if (!Number.isSafeInteger(row.command_accepted_at_utc)
          || row.command_accepted_at_utc !== row.cycle_accepted_at_utc) {
          throw Object.assign(new Error('timeout accepted time mismatch'), { code: 'STATE_CONFLICT' });
        }
      }
    }

    function verifyResolve(job, rows) {
      const row = rows[0];
      if (!row || row.command_status !== 'resolved_unknown') {
        throw Object.assign(new Error('resolve read-back failed'), { code: 'STATE_CONFLICT' });
      }
      if (row.cycle_status && row.cycle_status !== 'resolved_unknown') {
        throw Object.assign(new Error('resolve cycle state conflict'), { code: 'STATE_CONFLICT' });
      }
      if (Number.isSafeInteger(row.cycle_accepted_at_utc)
        && row.command_accepted_at_utc !== row.cycle_accepted_at_utc) {
        throw Object.assign(new Error('resolve accepted time mismatch'), { code: 'STATE_CONFLICT' });
      }
    }

    function buildSteps(job) {
      const at = job.params.atUtc;
      if (job.action === 'accepted') {
        return [
          { key: 'begin', params: {} },
          { key: 'insert-command', params: {
            $id: job.requestId, $status: 'accepted', $reason: job.params.reason || null,
            $accepted: at, $ended: null, $created: at, $source: job.params.source || null,
          } },
          { key: 'accept-command', params: { $id: job.requestId, $at: at } },
          { key: 'insert-cycle', params: { $id: job.requestId, $status: 'accepted', $accepted: at } },
          { key: 'read-state', params: { $id: job.requestId }, post: verifyAccepted },
          { key: 'commit', params: {} },
        ];
      }
      if (job.action === 'pending') {
        return [
          { key: 'begin', params: {} },
          { key: 'insert-command', params: {
            $id: job.requestId, $status: 'pending', $reason: null,
            $accepted: null, $ended: null, $created: at, $source: job.params.source || null,
          } },
          { key: 'commit', params: {} },
        ];
      }
      if (job.action === 'completed' || job.action === 'rejected') {
        return [
          { key: 'begin', params: {} },
          { key: 'read-state', params: { $id: job.requestId }, post: buildTerminalPlan },
        ];
      }
      if (job.action === 'timeout') {
        return [
          { key: 'begin', params: {} },
          { key: 'timeout-command', params: { $id: job.requestId, $at: at } },
          { key: 'timeout-cycle', params: { $id: job.requestId } },
          { key: 'read-state', params: { $id: job.requestId }, post: verifyTimeout },
          { key: 'commit', params: {} },
        ];
      }
      if (job.action === 'resolve') {
        return [
          { key: 'begin', params: {} },
          { key: 'resolve-command', params: { $id: job.requestId, $at: at } },
          { key: 'resolve-cycle', params: { $id: job.requestId } },
          { key: 'read-state', params: { $id: job.requestId }, post: verifyResolve },
          { key: 'commit', params: {} },
        ];
      }
      if (job.action === 'query') {
        const q = job.params.query;
        const step = { key: q, params: {} };
        if (['hourly', 'daily', 'range', 'range-rows', 'unknown'].includes(q)) {
          step.params = { $start: job.params.startUtc, $end: job.params.endUtc };
        } else if (q === 'request') {
          step.params = { $id: job.params.id };
        }
        return [step];
      }
      throw Object.assign(new Error(`unsupported action ${job.action}`), { code: 'ACTION_UNSUPPORTED' });
    }

    function startJob(job) {
      job.attempts += 1;
      job.trace = [];
      job.result = null;
      job.queryRows = undefined;
      job.pending = null;
      job.rollbacking = false;
      job.txOpen = false;
      job.stepIndex = 0;
      job.planCursor = undefined;
      try {
        job.steps = buildSteps(job);
      } catch (error) {
        finishFailure(job, error);
        return;
      }
      runNext(job);
    }

    function pump() {
      if (closing || active || retryPending || queue.length === 0) return;
      active = queue.shift();
      startJob(active);
    }

    function enqueue(job) {
      if (closing) {
        emitJobResult(job, false, { code: 'SHUTDOWN' });
        return;
      }
      if (queue.length >= queueCapacity) {
        emitJobResult(job, false, { code: 'QUEUE_FULL', queueCapacity });
        return;
      }
      queue.push(job);
      pump();
    }

    function handleRelease(msg) {
      if (!isPlainObject(msg.params) || typeof msg.params.jobId !== 'string') {
        sendResult({ type: 'result', ok: false, code: 'JOB_ID_INVALID', requestId: msg.requestId || null });
        return;
      }
      if (!active || active.jobId !== msg.params.jobId || !active.held) {
        sendResult({ type: 'result', ok: false, code: 'NOT_HELD', jobId: msg.params.jobId, requestId: msg.requestId || null });
        return;
      }
      active.held = false;
      active.holdDone = true;
      sendResult({ type: 'released', requestId: active.requestId, jobId: active.jobId });
      runNext(active);
    }

    function handleExternal(msg) {
      if (msg.action === 'release') { handleRelease(msg); return; }
      const checked = validateExternal(msg, allowTestHooks);
      if (checked.error) {
        sendResult({ type: 'result', ok: false, code: 'VALIDATION', error: { code: 'VALIDATION', message: checked.error }, requestId: msg.requestId || null });
        return;
      }
      const job = {
        requestId: checked.value.requestId,
        action: checked.value.action,
        params: checked.value.params,
        jobId: crypto.randomUUID(),
        attempts: 0,
        trace: [],
      };
      if (job.action === 'telemetry') {
        const retain = job.params.retain === true;
        sendResult({
          type: 'result', ok: true, requestId: job.requestId, jobId: job.jobId, action: 'telemetry',
          result: {
            fresh: !retain,
            source: retain ? 'retained' : 'live',
            lastKnown: retain,
            deviceEvidence: !retain,
          },
          trace: [],
        });
        return;
      }
      enqueue(job);
    }

    function handleSqlSuccess(msg) {
      const meta = msg.__mypet;
      if (!active || !meta || meta.jobId !== active.jobId || !active.pending || meta.step !== active.pending.key) return;
      const job = active;
      const step = active.pending.step;
      clearStepTimer();
      completeTrace(job, true, msg.payload, null);
      job.pending = null;

      if ((job.canceled || closing) && step.key !== 'rollback') {
        job.canceled = true;
        if (job.txOpen) {
          job.steps = [{ key: 'rollback', params: {} }];
          job.stepIndex = 0;
          sendStep(job);
        } else {
          finishFailure(job, { code: 'SHUTDOWN', message: 'closed before transaction' });
        }
        return;
      }

      if (step.key === 'begin') job.txOpen = true;
      if (step.key === 'commit' || step.key === 'rollback') job.txOpen = false;

      if (step.key === 'rollback') {
        job.rollbacking = false;
        if (job.canceled || closing) {
          finishFailure(job, { code: 'SHUTDOWN', message: 'transaction rolled back during shutdown' });
        } else {
          retryOrFail(job, job.originalError || { code: 'ERROR', message: 'rolled back' });
        }
        return;
      }

      if (step.post) {
        try {
          step.post(job, Array.isArray(msg.payload) ? msg.payload : []);
        } catch (error) {
          failJob(job, error);
          return;
        }
      }

      if (job.action === 'query') {
        job.queryRows = Array.isArray(msg.payload) ? msg.payload : [];
        finishSuccess(job, { rows: job.queryRows });
        return;
      }

      const hold = job.params.testHold;
      const holdNow = allowTestHooks && !job.holdDone
        && ((hold === 'after-begin' && step.key === 'begin')
          || (hold === 'after-command' && step.key === 'complete-command'));
      if (holdNow) {
        job.stepIndex += 1;
        job.held = true;
        sendResult({ type: 'held', requestId: job.requestId, jobId: job.jobId, step: hold });
        return;
      }

      job.stepIndex += 1;
      runNext(job);
    }

    function handleSqlError(msg) {
      const meta = msg.__mypet;
      if (!active || !meta || meta.jobId !== active.jobId) return;
      const job = active;
      clearStepTimer();
      job.pending = null;
      completeTrace(job, false, null, msg.error);
      failJob(job, msg.error || { code: 'SQL_ERROR', message: 'unknown SQL error' });
    }

    node.on('input', function (msg, send, done) {
      try {
        if (msg && msg.__mypet && msg.__mypet.kind === 'sql' && msg.error) {
          handleSqlError(msg);
          return;
        }
        if (msg && msg.__mypet && msg.__mypet.kind === 'sql' && !msg.error) {
          handleSqlSuccess(msg);
          return;
        }
        handleExternal(msg);
      } catch (error) {
        sendResult({ type: 'result', ok: false, code: 'INTERNAL', error: safeError(error), requestId: msg && msg.requestId || null });
      } finally {
        if (done) done();
      }
    });

    node.on('close', function (removed, done) {
      if (typeof removed === 'function') { done = removed; }
      closing = true;
      closeDone = done;
      for (const job of queue.splice(0)) {
        emitJobResult(job, false, { code: 'SHUTDOWN' });
      }
      if (!active) {
        maybeCloseDone();
        return;
      }
      active.canceled = true;
      active.held = false;
      if (active.txOpen) {
        active.steps = [{ key: 'rollback', params: {} }];
        active.stepIndex = 0;
        sendStep(active);
      } else {
        finishFailure(active, { code: 'SHUTDOWN', message: 'closed before transaction' });
      }
      closeTimer = setTimeout(() => {
        maybeCloseDone();
      }, 1500);
    });

    node.getQueueState = function getQueueState() {
      return {
        active: active ? {
          jobId: active.jobId,
          requestId: active.requestId,
          action: active.action,
          held: active.held === true,
          stepIndex: active.stepIndex,
          txOpen: active.txOpen === true,
        } : null,
        queued: queue.map((job) => ({ jobId: job.jobId, requestId: job.requestId, action: job.action })),
        closing,
        capacity: queueCapacity,
      };
    };

    node.status({ fill: 'grey', shape: 'ring', text: 'history writer ready' });
  }

  RED.nodes.registerType('mypet-history-writer', HistoryWriter);
};
