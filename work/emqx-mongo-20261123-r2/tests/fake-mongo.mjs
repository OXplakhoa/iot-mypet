import assert from 'node:assert/strict';

const read = (object, key) => key.split('.').reduce((value, part) => value?.[part], object);
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const order = (a, b, spec) => {
  for (const [key, direction] of Object.entries(spec)) {
    const diff = compare(read(a, key), read(b, key));
    if (diff) return diff * direction;
  }
  return 0;
};

function matches(row, spec) {
  return Object.entries(spec).every(([key, expected]) => {
    if (key === '$or') return expected.some((clause) => matches(row, clause));
    const value = read(row, key);
    if (expected === null || typeof expected !== 'object' || expected instanceof Date) return value === expected;
    return Object.entries(expected).every(([op, val]) => {
      if (op === '$in') return val.includes(value);
      if (typeof value !== typeof val || value === null || value === undefined ||
          (val instanceof Date && !(value instanceof Date))) return false;
      if (op === '$gte') return value >= val;
      if (op === '$lt') return value < val;
      if (op === '$lte') return value <= val;
      throw Error('Unhandled match operator ' + op);
    });
  });
}

function expr(row, form) {
  if (typeof form === 'string' && form.startsWith('$')) return read(row, form.slice(1));
  if (form === null || typeof form !== 'object') return form;
  if (Array.isArray(form)) return form.map((item) => expr(row, item));
  const [[op, spec]] = Object.entries(form);
  const args = Array.isArray(spec) ? expr(row, spec) : [];
  switch (op) {
    case '$in': return args[1].includes(args[0]);
    case '$eq': return args[0] === args[1];
    case '$ne': return args[0] !== args[1];
    case '$gt': return args[0] > args[1];
    case '$ifNull': return args[0] ?? args[1];
    case '$and': return args.every(Boolean);
    case '$not': return !args[0];
    case '$cond': return args[0] ? args[1] : args[2];
    case '$toDate': return new Date(expr(row, spec));
    case '$dateToString': {
      assert.equal(spec.timezone, '+07:00');
      const iso = new Date(+expr(row, spec.date) + 7 * 3600000).toISOString();
      if (spec.format === '%Y-%m-%d') return iso.slice(0, 10);
      assert.equal(spec.format, '%Y-%m-%d %H');
      return iso.slice(0, 13).replace('T', ' ');
    }
    default: throw Error('Unhandled expression ' + op);
  }
}

function stages(rows, pipeline, sources) {
  for (const stage of pipeline) {
    const [[op, spec]] = Object.entries(stage);
    switch (op) {
      case '$match': rows = rows.filter((row) => matches(row, spec)); break;
      case '$sort': rows.sort((a, b) => order(a, b, spec)); break;
      case '$lookup': rows = rows.map((row) => ({ ...row, [spec.as]: sources(spec.from)
        .filter((item) => item[spec.foreignField] === row[spec.localField]) })); break;
      case '$unwind': {
        const path = (typeof spec === 'string' ? spec : spec.path).slice(1);
        rows = rows.flatMap((row) => {
          const items = row[path];
          if (!items.length) return spec.preserveNullAndEmptyArrays ? [{ ...row, [path]: undefined }] : [];
          return items.map((item) => ({ ...row, [path]: item }));
        });
        break;
      }
      case '$group': {
        const groups = new Map();
        for (const row of rows) {
          const key = expr(row, spec._id);
          const acc = groups.get(key) || { _id: key };
          for (const [field, aggregate] of Object.entries(spec)) {
            if (field === '_id') continue;
            assert.deepEqual(Object.keys(aggregate), ['$sum']);
            const val = expr(row, aggregate.$sum);
            acc[field] = (acc[field] || 0) + (typeof val === 'number' ? val : 0);
          }
          groups.set(key, acc);
        }
        rows = [...groups.values()];
        break;
      }
      case '$project': rows = rows.map((row) => Object.fromEntries(
        Object.entries(spec).filter(([, form]) => form !== 0).map(([key, form]) =>
          [key, form === 1 ? row[key] : expr(row, form)]).filter(([, value]) => value !== undefined))); break;
      default: throw Error('Unhandled stage ' + op);
    }
  }
  return rows;
}

export function fakeMongo() {
  let data = new Map();
  const source = (name) => {
    if (!data.has(name)) data.set(name, new Map());
    return data.get(name);
  };
  const rows = (name) => structuredClone([...source(name).values()]);
  const fake = { offline: false, failReplace: undefined, events: [], indexes: [], rows };
  const healthy = () => {
    if (fake.offline) throw new Error('fixture outage');
  };
  const client = {
    withSession: (callback) => callback({
      async withTransaction(reader) {
        healthy();
        const before = structuredClone(data);
        try {
          const result = await reader();
          fake.events.push('commit');
          return result;
        } catch (error) {
          data = before;
          throw error;
        }
      },
    }),
    async close() {},
  };
  const db = {
    collection(name) {
      return {
        async createIndex(fields, options) {
          healthy();
          source(name);
          fake.indexes.push({ name, fields, options });
        },
        async findOne(key) {
          healthy();
          return rows(name).find((row) => matches(row, key)) ?? null;
        },
        async countDocuments(key) {
          healthy();
          return rows(name).filter((row) => matches(row, key)).length;
        },
        find(key) {
          let sort = {}, limit = Infinity;
          return {
            sort(next) { sort = next; return this; },
            limit(next) { limit = next; return this; },
            async toArray() {
              healthy();
              return rows(name).filter((row) => matches(row, key)).sort((a, b) => order(a, b, sort)).slice(0, limit);
            },
          };
        },
        aggregate(pipeline) {
          return { async toArray() { healthy(); return stages(rows(name), pipeline, rows); } };
        },
        async replaceOne(key, row, options) {
          healthy();
          if (fake.failReplace === name) throw new Error('fixture failure during write');
          assert.ok(options.session);
          assert.equal(key._id, row._id);
          source(name).set(row._id, structuredClone(row));
        },
        async updateOne(key, spec, options) {
          healthy();
          assert.equal(options.upsert, true);
          if (source(name).has(key._id)) return { upsertedCount: 0 };
          source(name).set(key._id, structuredClone(spec.$setOnInsert));
          return { upsertedCount: 1 };
        },
      };
    },
    listCollections() { return { async toArray() { healthy(); return [...data.keys()].map((name) => ({ name })); } }; },
    async command(cmd) { healthy(); assert.deepEqual(cmd, { ping: 1 }); },
  };
  return Object.assign(fake, { client, db });
}
