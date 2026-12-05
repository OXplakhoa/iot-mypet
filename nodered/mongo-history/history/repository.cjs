'use strict';

const { computeMass, TERMINAL_COMMAND } = require('./policy.cjs');

const DAY = 86400000;
const BUCKET = 300000;
const DEVICE = 'feeder01';
const OPEN = ['pending', 'accepted', 'timeout'];
const LATE = ['timeout', 'resolved_unknown'];

function failure(code) {
  return Object.assign(new Error(code), { code });
}

function evolve(command, cycle, { requestId, action, params }, mode) {
  const at = params.atUtc;
  const id = { _id: requestId, request_id: requestId };
  const initial = {
    ...id, status: 'pending', reason: null, accepted_at_utc: null, ended_at_utc: null,
    created_at_utc: at, source: params.source ?? null, provenance: mode === 'mock' ? 'MOCK' : null,
    outcome_at_utc: at,
  };
  if (action === 'pending') return { command: command || initial, cycle };

  const next = { ...(command || initial) };
  let nextCycle = cycle && { ...cycle };
  const makeCycle = (accepted, source) => ({
    ...id, status: 'accepted', accepted_at_utc: accepted, dispensed_g: null, mass_status: null,
    net_bowl_delta_g: null, event_at_utc: null, event_time_quality: null, late_ack: 0,
    accepted_time_source: source,
  });
  const end = (status) => {
    Object.assign(next, { status, ended_at_utc: at, outcome_at_utc: at });
  };
  if (action === 'accepted') {
    if (next.status !== 'pending' && next.status !== 'accepted') throw failure('STATE_CONFLICT');
    next.status = 'accepted';
    next.accepted_at_utc ??= at;
    if (!command) next.reason = params.reason || null;
    nextCycle ??= makeCycle(at, 'receipt');
    if (nextCycle.status !== 'accepted' || nextCycle.accepted_at_utc !== next.accepted_at_utc) {
      throw failure('STATE_CONFLICT');
    }
  } else if (action === 'completed' || action === 'rejected') {
    if (TERMINAL_COMMAND.has(next.status)) {
      const same = next.status === action || next.status === action + '_after_timeout';
      if (same && nextCycle?.status === next.status &&
          next.accepted_at_utc === nextCycle.accepted_at_utc) return { command, cycle };
      throw failure('TERMINAL_CONFLICT');
    }
    if (!['pending', 'accepted', ...LATE].includes(next.status) ||
        (cycle && !['accepted', ...LATE].includes(cycle.status))) throw failure('STATE_CONFLICT');
    const late = LATE.includes(next.status);
    const event = params.eventAtUtc ?? at;
    const mass = action === 'completed' ? computeMass(params.mass, params.accessMode) : {};
    end(late ? action + '_after_timeout' : action);
    if (!command) next.created_at_utc = event;
    next.reason = params.reason || null;
    next.accepted_at_utc ??= event;
    nextCycle ??= makeCycle(event, 'fallback_terminal');
    if (nextCycle.accepted_at_utc !== next.accepted_at_utc) throw failure('STATE_CONFLICT');
    Object.assign(nextCycle, {
      status: next.status, dispensed_g: mass.dispensedG ?? null, mass_status: mass.massStatus ?? null,
      net_bowl_delta_g: mass.netDeltaG ?? null, event_at_utc: event,
      event_time_quality: late ? 'receipt_late_approx' : 'receipt_exact', late_ack: late ? 1 : 0,
    });
  } else if (action === 'timeout') {
    if (!command || !OPEN.includes(next.status)) throw failure('STATE_CONFLICT');
    if (next.status !== 'timeout') end('timeout');
    if (nextCycle) {
      if (!['accepted', 'timeout'].includes(nextCycle.status) ||
          nextCycle.accepted_at_utc !== next.accepted_at_utc) throw failure('STATE_CONFLICT');
      Object.assign(nextCycle, { status: 'timeout', event_at_utc: null,
        event_time_quality: 'unknown_outcome', late_ack: 0 });
    }
  } else if (action === 'resolve') {
    if (!command || !LATE.includes(next.status)) throw failure('STATE_CONFLICT');
    if (next.status === 'timeout') end('resolved_unknown');
    if (nextCycle) {
      if (!LATE.includes(nextCycle.status) ||
          nextCycle.accepted_at_utc !== next.accepted_at_utc) throw failure('STATE_CONFLICT');
      nextCycle.status = 'resolved_unknown';
    }
  } else if (action === 'not-published') {
    if (!command || cycle || !['pending', 'not_published'].includes(next.status)) throw failure('STATE_CONFLICT');
    if (next.status === 'pending') {
      end('not_published');
      next.reason = 'command was not passed to MQTT';
    }
  } else {
    throw failure('ACTION_UNSUPPORTED');
  }
  return { command: next, cycle: nextCycle };
}

function aggregateTotals(query, startUtc, endUtc) {
  const hourly = query === 'hourly';
  const label = hourly ? 'hour_local' : 'day_local';
  const range = query === 'range';
  const completed = { $in: ['$status', ['completed', 'completed_after_timeout']] };
  const measured = { $ne: [{ $ifNull: ['$dispensed_g', null] }, null] };
  const missing = { $and: [completed, { $not: [measured] }] };
  const count = (condition) => ({ $sum: { $cond: [condition, 1, 0] } });
  const match = { event_at_utc: { $gte: startUtc, $lt: endUtc } };
  if (hourly) match.event_time_quality = 'receipt_exact';
  const group = {
    _id: range ? null : { $dateToString: { date: { $toDate: '$event_at_utc' },
      format: hourly ? '%Y-%m-%d %H' : '%Y-%m-%d', timezone: '+07:00' } },
    completed: count(completed), measured: count(measured), missing: count(missing),
    unverified: count({ $eq: ['$mass_status', 'unverified_access'] }),
    grams_sum: { $sum: '$dispensed_g' },
    ...(hourly ? { terminal_rows: { $sum: 1 } } : { approx_time: count({ $eq: ['$late_ack', 1] }) }),
  };
  const project = Object.fromEntries(Object.keys(group).map((key) => [key, 1]));
  project._id = 0;
  project.grams_sum = { $cond: [{ $gt: ['$measured', 0] }, '$grams_sum', null] };
  if (!range) project[label] = '$_id';
  return [{ $match: match }, { $group: group }, { $sort: { _id: 1 } }, { $project: project }];
}

const cycleFields = ['dispensed_g', 'mass_status', 'net_bowl_delta_g', 'event_at_utc',
  'event_time_quality', 'late_ack', 'accepted_time_source'];
const join = (from, as) => ({ $lookup: { from, localField: '_id', foreignField: '_id', as } });

function ledgerPipeline({ query, id, startUtc, endUtc }) {
  const range = query === 'range-rows';
  const command = range ? '$command.' : '$';
  const cycle = range ? '$' : '$cycle.';
  const project = {
    _id: 0, request_id: 1, command_status: command + 'status', reason: command + 'reason',
    cycle_status: { $ifNull: [cycle + 'status', null] },
    cycle_accepted_at_utc: { $ifNull: [cycle + 'accepted_at_utc', null] },
  };
  for (const field of cycleFields) project[field] = { $ifNull: [cycle + field, null] };
  if (range) {
    project.source = { $cond: [{ $in: [{ $ifNull: ['$command.source', null] }, ['manual', 'schedule']] },
      '$command.source', 'unknown'] };
    project.provenance = '$command.provenance';
    return [{ $match: { event_at_utc: { $gte: startUtc, $lt: endUtc } } },
      { $sort: { event_at_utc: -1, request_id: 1 } }, join('commands', 'command'),
      { $unwind: '$command' }, { $project: project }];
  }
  project.command_accepted_at_utc = '$accepted_at_utc';
  project.ended_at_utc = 1;
  return [...(query === 'request' ? [{ $match: { _id: id } }] : []),
    { $sort: { _id: 1 } }, join('cycles', 'cycle'),
    { $unwind: { path: '$cycle', preserveNullAndEmptyArrays: true } }, { $project: project }];
}

function projectDays(rows, now) {
  const last = rows.at(-1);
  if (!last || now - last.atUtc > 6 * 3600000) return null;
  const days = new Map();
  let previous;
  for (const row of rows) {
    if (previous && row.levelPct >= previous.levelPct + 8) days.clear();
    days.set(Math.floor((row.atUtc + 7 * 3600000) / DAY), row);
    previous = row;
  }
  const keys = [...days.keys()];
  const run = [];
  for (let i = keys.length - 1; i >= 0; i--) {
    const point = days.get(keys[i]);
    const next = run[0];
    if (next && (keys[i + 1] - keys[i] !== 1 || next.atUtc - point.atUtc > 36 * 3600000 ||
        next.levelPct > point.levelPct)) break;
    run.unshift(point);
  }
  if (run.length < 4) return null;
  const span = (last.atUtc - run[0].atUtc) / DAY;
  const drop = run[0].levelPct - last.levelPct;
  const rate = drop / span;
  if (span < 3 || drop < 10 || rate < 2 || rate > 50) return null;
  const daysLeft = Math.floor((last.levelPct - 5) / rate);
  return daysLeft >= 1 && daysLeft <= 14 ? daysLeft : null;
}

async function ensureIndexes(db) {
  await db.collection('commands').createIndex({ status: 1, outcome_at_utc: 1 });
  await db.collection('cycles').createIndex({ event_at_utc: -1, request_id: 1 });
  await db.collection('cycles').createIndex({ event_time_quality: 1, event_at_utc: 1 });
  await db.collection('level_samples').createIndex({ device_id: 1, mode: 1, sampled_at: 1 });
  await db.collection('level_samples').createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 });
}

function transaction(client, body) {
  return client.withSession((session) => session.withTransaction(() => body(session), {
    readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, timeoutMS: 4000,
  }));
}

function repository(client, db, mode) {
  const commands = db.collection('commands');
  const cycles = db.collection('cycles');
  const samples = db.collection('level_samples');

  async function write(job) {
    return transaction(client, async (session) => {
      const key = { _id: job.requestId };
      const options = { session };
      const command = await commands.findOne(key, options);
      const cycle = await cycles.findOne(key, options);
      const next = evolve(command, cycle, job, mode);
      if (next.command !== command) await commands.replaceOne(key, next.command, { ...options, upsert: true });
      if (next.cycle && next.cycle !== cycle) await cycles.replaceOne(key, next.cycle, { ...options, upsert: true });
      // The gate may publish only a newly inserted pending intent.
      return { inserted: job.action === 'pending' && command === null };
    });
  }
  async function query(params, now = Date.now()) {
    const { query: name, startUtc, endUtc } = params;
    if (['hourly', 'daily', 'range'].includes(name)) {
      const rows = await cycles.aggregate(aggregateTotals(name, startUtc, endUtc)).toArray();
      if (name === 'range' && rows.length === 0) {
        return { rows: [{ completed: null, measured: null, missing: null, unverified: null,
          approx_time: null, grams_sum: null }] };
      }
      return { rows };
    }
    if (name === 'unknown') {
      return { rows: await commands.aggregate([
        { $match: { status: { $in: LATE }, outcome_at_utc: { $gte: startUtc, $lt: endUtc } } },
        { $group: { _id: '$status', n: { $sum: 1 } } },
        { $sort: { _id: 1 } }, { $project: { _id: 0, status: '$_id', n: 1 } },
      ]).toArray() };
    }
    if (['all', 'request', 'range-rows'].includes(name)) {
      const collection = name === 'range-rows' ? cycles : commands;
      const rows = await collection.aggregate(ledgerPipeline(params)).toArray();
      for (const row of rows) if (row.provenance !== 'MOCK') delete row.provenance;
      return { rows };
    }
    if (name === 'counts') {
      return { rows: await transaction(client, async (session) => [{
        commands: await commands.countDocuments({}, { session }),
        cycles: await cycles.countDocuments({}, { session }),
      }]) };
    }
    if (name === 'schema') {
      const entries = await db.listCollections({ type: 'collection' }, { nameOnly: true }).toArray();
      const own = new Set(['commands', 'cycles', 'level_samples']);
      return { rows: entries.map(({ name }) => name).filter((name) => own.has(name)).sort().map((name) => ({ name })) };
    }
    if (name !== 'level-7d') throw failure('QUERY_INVALID');
    const data = await samples.find({ device_id: DEVICE, mode,
      sampled_at: { $gte: new Date(now - 7 * DAY), $lte: new Date(now) } })
      .sort({ sampled_at: 1 }).limit(2017).toArray();
    const rows = data.map((sample) => ({ atUtc: +sample.sampled_at, levelPct: sample.level_pct }));
    return { rows, mode, days: mode === 'device' ? projectDays(rows, now) : null };
  }
  async function sample(at, level) {
    const _id = DEVICE + ':' + mode + ':' + Math.floor(at / BUCKET);
    const row = { _id, device_id: DEVICE, mode, sampled_at: new Date(at),
      level_pct: level, expires_at: new Date(at + 30 * DAY) };
    const result = await samples.updateOne({ _id }, { $setOnInsert: row }, { upsert: true });
    return result.upsertedCount === 1;
  }
  function recover(now) {
    return commands.find({ $or: [
      { status: { $in: OPEN } },
      { status: 'resolved_unknown', outcome_at_utc: { $gte: now - 1800000 } },
    ] }).toArray();
  }
  return { write, query, sample, recover };
}

module.exports = { BUCKET, DEVICE, evolve, ensureIndexes, failure, projectDays, repository, transaction };
