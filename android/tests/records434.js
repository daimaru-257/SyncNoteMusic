'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync((process.argv[2]||'app/src/main/assets')+'/mobile.js','utf8');
const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const draft='draft.d0',key='tap.d0',raw='One\nTwo';
const data={prefs:{pinSequence:['list:dead','list:live','song:d1']},lists:[{pinKey:'live'}],
 [draft]:raw,[key]:{source:draft,version:4,raw,stamps:[30]},[key+'.1']:{source:draft,version:2,raw,stamps:[80]}};
let request,submissions=0;
const c={dates:[],generation:7,recordKeys:()=>Object.keys(data),recordValue:k=>JSON.stringify(data[k]),normalizeEdits:x=>x,
 transientDrafts:new Map(),sourceVersion:()=>4,dirty:true,rollback:null,pendingRestore:null,readingBackup:null,
 clearTimeout(){},backupTimer:0,sheetType:'',scheduleBackup(){},submitBackup:(_,o)=>{request=o;submissions++}};
vm.runInNewContext(src.match(/const dataKey=.*;/)[0]+'\n'+part('function withoutOrphanPins','function checkSnapshot')+
 part('let retrySlot','function revert')+part('function restoreValues','let readingBackup')+
 part('function makeBackup','document.addEventListener'),c);
const snap=c.values();
assert.deepEqual(Array.from(snap.prefs.pinSequence),['list:live','song:d1']);
assert.equal(snap[key].bound,true);assert.equal(snap[key+'.1'].bound,false);
for(const edits of [true,false]){
 const next=c.restoreValues(snap,snap,{edits,lists:true});
 assert.equal(next[key].version,8);assert.equal(next[key+'.1'].version,null);
}
delete snap[key].bound;
assert.equal(c.restoreValues(snap,snap,{edits:true})[key].version,null);
vm.runInNewContext('resumeBackup();makeBackup()',c);
assert.ok(request.deferred);
vm.runInNewContext('makeBackup();makeBackup(false,true)',c);
assert.equal(submissions,1);assert.ok(request.deferred&&request.job);
vm.runInNewContext('makeBackup(true)',c);assert.equal(submissions,2);assert.equal(request.export,true);
assert.ok(vm.runInNewContext('backupJob&&retrySlot',c));
console.log('PASS source identity, old ZIP isolation, orphan pins and deferred retry routing');
