'use strict';
// Exercise the Android-only path against a revisioned in-memory bridge.
// Pass the extracted, signed APK's assets directory to run the same tests there.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=process.argv[2]||'app/src/main/assets';
const src=fs.readFileSync(root+'/mobile.js','utf8');
const suite=src.match(/const dataKey=.*;/)[0]+'\nconst transientDrafts=new Map(),prefs={};\n'+
 src.slice(src.indexOf('const durable='),src.indexOf('let round='))+'\nhydrateRecords();';
let revision=0,fail=false;
const db={},isolated={};
const Android={
 readRecords(){return JSON.stringify({revision,values:db})},
 commitRecords(expected,delta){
  if(expected!==revision||fail)return -1;
  for(const [k,v] of Object.entries(JSON.parse(delta)))if(v===null)delete db[k];else db[k]=v;
  return ++revision
 },
 migrateRecords(expected,delta,bad){
  assert.equal(revision,expected);Object.assign(isolated,JSON.parse(bad));
  for(const k of Object.keys(isolated))delete db[k];
  return this.commitRecords(expected,delta)
 }
};
class Storage{
 getItem(k){return this[k]??null}
 setItem(){throw Error('no room')}
 removeItem(k){delete this[k]}
}
function boot(rows={}){
 const page={window:{Android},Android,localStorage:Object.assign(new Storage(),rows),toast(){},scheduleBackup(){},$:()=>({})};
 vm.runInNewContext(suite,page);
 return page
}
const raw='Text'.repeat(70000),draft='draft.d0',edit='edit.d0';
let page=boot({[draft]:JSON.stringify(raw),'draft.d1':'{',lists:'[{"name":"Test","ids":["d0"]}]'});
assert.equal(isolated['draft.d1'],'{');assert.equal(page.recordValue('draft.d1'),null);
assert.equal(JSON.parse(page.recordValue('lists'))[0].name,'Test');
const apply=()=>page.writeRecords({[edit]:{raw,delta:0}},[draft]);
fail=true;assert.equal(apply(),false);assert.equal(page.recordValue(draft),db[draft]);
assert.equal(page.recordValue(edit),null);fail=false;
assert.ok(apply());assert.equal(db[draft],undefined);
db['draft.d2']='not-json';page=boot();
assert.equal(isolated['draft.d2'],'not-json');assert.equal(JSON.parse(page.recordValue(edit)).raw,raw);
assert.equal(page.recordValue(draft),null);
assert.deepEqual(Object.keys(db).sort(),[edit,'lists']);
console.log('PASS initial and subsequent quarantine, no browser quota, rejected apply, atomic exchange and reload');
