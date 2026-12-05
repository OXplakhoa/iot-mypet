// A2 owner extras every 2 s: only values the system already holds. Nothing is invented; a key the firmware
// does not send stays undefined and the page shows "Chưa có dữ liệu".
const now=Date.now(), last=flow.get('lastTelemetry'), st=flow.get('lastStatus');
const d=(last&&last.data&&typeof last.data==='object')?last.data:{};
const num=v=>(typeof v==='number'&&Number.isFinite(v))?v:undefined;
return {a2:{
  serverNow:now,
  mode:(function(){const m=env.get('MYPET_DEVICE_MODE');return typeof m==='string'&&m?m.toLowerCase().slice(0,16):null;})(),
  telAt:last?last.at:null,
  telLive:last?last.live===true:null,
  statusAt:st?st.at:null,
  lowFood:typeof d.lowFood==='boolean'?d.lowFood:null,
  device:{uptimeS:num(d.uptimeS),rssi:num(d.rssi),fw:typeof d.fw==='string'?d.fw.slice(0,40):undefined,heapFree:num(d.heapFree),chipTempC:num(d.chipTempC)},
  activity:(flow.get('a2Activity')||[]).slice(-20)
}};
