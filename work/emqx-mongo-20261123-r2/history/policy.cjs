'use strict';

// Port B input validation and mass policy.
const REQUEST_ID = /^[A-Za-z0-9._:-]{1,47}$/;
const ACTIONS = new Set(['accepted', 'completed', 'rejected', 'timeout', 'resolve', 'pending', 'query', 'telemetry', 'not-published']);
const TERMINAL_COMMAND = new Set(['completed', 'rejected', 'completed_after_timeout', 'rejected_after_timeout']);
const MASS_STATUSES = new Set(['ok', 'unstable', 'no_bowl', 'overload_suspected', 'uncalibrated', 'sensor_fault', 'interference_suspected']);
const ACCESS_VERIFIED = new Set(['supervised', 'access_controlled']);
const NO_FOOD_FLOOR_G = 2.0;
const MAX_REASON = 200;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}
function isSafeInteger(value) {
  return Number.isSafeInteger(value);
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

function validateExternal(msg) {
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
    'not-published': ['atUtc'],
  };
  const allowed = new Set(allowedByAction[action] || []);
  for (const key of Object.keys(params)) {
    if (!allowed.has(key)) return { error: `UNEXPECTED_PARAM:${key}` };
    if (params[key] === undefined) return { error: `UNDEFINED_PARAM:${key}` };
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
    if (!['hourly', 'daily', 'range', 'range-rows', 'unknown', 'request', 'all', 'counts', 'schema', 'level-7d'].includes(params.query)) {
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
  return { value: { requestId: msg.requestId, action, params: clone(params) } };
}

module.exports = { REQUEST_ID, TERMINAL_COMMAND, computeMass, validateExternal };
