if(msg.stage3==='feed')return [{topic:'source',payload:'manual'},null,null,null];
if(msg.stage3==='test')return [{topic:'source',payload:'schedule'},null,null,null];
if(msg.stage3==='select' && typeof msg.value==='string')return [null,{topic:'resolve',payload:msg.value},null,null];
if(msg.stage3==='resolve')return [null,{topic:'resolve',payload:{action:'resolve',confirm:true}},null,null];
if(msg.stage3==='range' && (msg.value===7||msg.value===30))return [null,null,{stage3range:msg.value},null];
return null;
