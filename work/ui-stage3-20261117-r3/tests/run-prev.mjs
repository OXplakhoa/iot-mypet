// Runs every previous Stage 3 test (copied in tests/prev/) against the R3 candidate without touching earlier work dirs.
// It assembles a scratch replica shaped like work/ui-stage3-20261116-r2 (whose tests compare against the DATEFIX base
// 6ba212c4… and the reviewed 3eeb7ce9…), then overwrites the candidate files with the R3 ones.
// Usage: node tests/run-prev.mjs <empty scratch dir>
import {cpSync,mkdirSync,symlinkSync,readdirSync,writeFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';import {dirname,resolve,join} from 'node:path';import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),work=resolve(root,'..'),scratch=resolve(process.argv[2]||'');
if(!process.argv[2]||readdirSync(scratch).length)throw Error('need an empty scratch dir');
const rep=join(scratch,'ui-stage3-20261116-r2');
cpSync(join(work,'ui-stage3-20261116-r2'),rep,{recursive:true});
mkdirSync(join(scratch,'ui-stage3-20261116'));cpSync(join(work,'ui-stage3-20261116/flows-stage3.json'),join(scratch,'ui-stage3-20261116/flows-stage3.json'));
symlinkSync(join(work,'history-s3b2-20261026'),join(scratch,'history-s3b2-20261026'));
for(const f of ['flows-stage3.json','stage3-template.html','stage3-theme.html','stage3-history.js','stage3-dispatch.js','stage3-correlate.js','preview/stage3-preview.html'])cpSync(join(root,f),join(rep,f));
for(const f of readdirSync(join(root,'tests/prev')))cpSync(join(root,'tests/prev',f),join(rep,'tests',f));
let log='',failed=0;
for(const t of ['stage3.mjs','fix4.mjs','calendar-fix2.mjs','digest-fix3.mjs','preview-bootstrap.mjs','nodered-runtime.mjs']){
  const r=spawnSync(process.execPath,[join(rep,'tests',t)],{cwd:rep,encoding:'utf8',env:{...process.env,TMPDIR:scratch}});
  log+=`### ${t} (exit ${r.status})\n${r.stdout}${r.stderr}`;if(r.status!==0)failed++;}
writeFileSync(join(scratch,'prev-tests.stdout.txt'),log);process.stdout.write(log);
console.log(failed?`PREVIOUS SUITES FAILED: ${failed}`:'PREVIOUS SUITES: all exit 0');if(failed)process.exitCode=1;
