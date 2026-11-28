'use strict';
module.exports = {
  uiHost: '127.0.0.1',
  uiPort: __PORT__,
  flowFile: 'flows.json',
  credentialSecret: false,
  projects: { enabled: false },
  telemetry: false,
  functionExternalModules: false,
  httpAdminRoot: '/',
  httpNodeRoot: '/',
  logging: {
    console: { level: 'info', metrics: false, audit: false },
  },
};
