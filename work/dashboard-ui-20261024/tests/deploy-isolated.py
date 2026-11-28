from pathlib import Path
import json,urllib.request,hashlib
w=Path(__file__).resolve().parent.parent
runtime=Path('/private/var/folders/jm/zmf9vlw57z123hqmlg683xq40000gn/T/mypet-staging-PLYPAG')
assert runtime.name.startswith('mypet-staging-')
source=w/'nodered/mypet-flow.json';f=json.loads(source.read_text());old=json.loads((runtime/'flow-import.json').read_text());oldby={n['id']:n for n in old}
for n in f:
 if n['type']=='mqtt-broker':n.update({k:oldby[n['id']][k] for k in ['broker','port','credentials']})
 if n['type']=='tls-config':n.update({k:oldby[n['id']][k] for k in ['ca','certType','servername']})
 # Clock is exercised by explicit inject below; never allow real timed actions in UI test.
 if n['id'] in ['sched-morning','sched-evening']:n['crontab']=''
f.extend([{'id':'ui-test-reset','type':'inject','z':'7f3a1b2c9d4e5f61','name':'TEST ONLY reset temporary context','props':[{'p':'payload'}],'payload':'','payloadType':'date','wires':[['ui-test-reset-state']]},{'id':'ui-test-reset-state','type':'function','z':'7f3a1b2c9d4e5f61','func':"flow.set('pending',{});flow.set('history',[]);flow.set('lastAck',null);flow.set('resolveSelected',null);return null;",'outputs':1,'wires':[[]]}])
token=(runtime/'token.txt').read_text().strip()
req=urllib.request.Request('http://127.0.0.1:63488/flows',data=json.dumps(f).encode(),headers={'Content-Type':'application/json','Authorization':'Bearer '+token,'Node-RED-Deployment-Type':'full'},method='POST')
with urllib.request.urlopen(req,timeout=25) as r:print('DEPLOY_TEST_HTTP',r.status)
print('SOURCE_SHA256',hashlib.sha256(source.read_bytes()).hexdigest())
