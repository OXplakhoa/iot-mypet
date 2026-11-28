'use strict';
const path = require('path');
const root = process.env.MYPET_TRIAL_CANDIDATE;
if (!root) throw new Error('MYPET_TRIAL_CANDIDATE is required');
module.exports = require(path.join(root, 'nodes', 'history-writer.cjs'));
