'use strict';
module.exports = {
  uiHost: '127.0.0.1',
  uiPort: 60718,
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
