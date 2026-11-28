'use strict';

module.exports = function sqlRouter(RED) {
  function SqlRouter(config) {
    RED.nodes.createNode(this, config);
    const node = this;
    const order = Array.isArray(config.order) ? config.order : [];
    node.on('input', function (msg) {
      const index = order.indexOf(msg.sqlKey);
      if (index < 0) {
        node.error(`unknown sqlKey ${msg.sqlKey}`, msg);
        return;
      }
      const outputs = new Array(order.length).fill(null);
      outputs[index] = msg;
      node.send(outputs);
    });
  }
  RED.nodes.registerType('mypet-sql-router', SqlRouter);
};
