/**
 * Minimal Node-RED host shim for a module-level SQLite probe.
 *
 * It provides only registration, EventEmitter lifecycle, getNode, settings,
 * send/error/status capture and a close hook. It is NOT a Node-RED server,
 * Catch node, message-cloning layer or runtime integration.
 */
import { EventEmitter } from 'node:events';

function safeClone(value) {
  if (value === undefined) return null;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return { unserializable: String(value) };
  }
}

function normalizeError(error) {
  if (error === undefined || error === null) return null;
  if (typeof error === 'string') return { message: error };
  return {
    name: error.name || null,
    message: error.message || String(error),
    code: error.code ?? null,
    errno: error.errno ?? null,
  };
}

function initNode(node, config) {
  const emitter = new EventEmitter();
  for (const method of [
    'on', 'once', 'emit', 'listeners', 'removeListener', 'removeAllListeners', 'off',
  ]) {
    node[method] = emitter[method].bind(emitter);
  }
  node.id = config.id;
  node.name = config.name || '';
  node.type = config.type || '';
  node.sent = [];
  node.errors = [];
  node.statuses = [];
  node.logs = [];

  node.status = (status) => {
    node.statuses.push(safeClone(status));
  };
  node.send = (msg) => {
    const copy = safeClone(msg);
    node.sent.push(copy);
    node.emit('shim:send', copy);
  };
  node.error = (error, msg) => {
    const captured = { error: normalizeError(error), msg: safeClone(msg) };
    node.errors.push(captured);
    node.emit('shim:error', captured);
  };
  node.warn = (text) => { node.logs.push({ level: 'warn', text: String(text) }); };
  node.log = (text) => { node.logs.push({ level: 'log', text: String(text) }); };
  node.debug = (text) => { node.logs.push({ level: 'debug', text: String(text) }); };
  node.trace = (text) => { node.logs.push({ level: 'trace', text: String(text) }); };
  node.context = () => ({
    get: () => undefined,
    set: () => {},
  });
}

export function createRed({ reconnectMs = 20000 } = {}) {
  const registry = {};
  const instances = {};

  const RED = {
    settings: { sqliteReconnectTime: reconnectMs },
    nodes: {
      createNode: initNode,
      registerType(type, constructor) {
        registry[type] = constructor;
      },
      getNode(id) {
        return instances[id];
      },
    },
  };

  return { RED, registry, instances };
}

export function resetNode(node) {
  node.sent.length = 0;
  node.errors.length = 0;
  node.statuses.length = 0;
  node.logs.length = 0;
}

export { safeClone, normalizeError };
