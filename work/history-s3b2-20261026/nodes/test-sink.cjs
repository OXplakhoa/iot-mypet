'use strict';

module.exports = function testSink(RED) {
  function Sink(config) {
    RED.nodes.createNode(this, config);
    const node = this;
    this.records = [];
    this.on('input', function (msg) {
      const copy = JSON.parse(JSON.stringify(msg));
      node.records.push(copy);
      node.emit('record', copy);
    });
  }
  RED.nodes.registerType('mypet-test-sink', Sink);
};
