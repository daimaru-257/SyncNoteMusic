'use strict';
// node tests/records433.js [APK assets directory]
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=process.argv[2]||'app/src/main/assets';
const src=fs.readFileSync(root+'/mobile.js','utf8');
const col=fs.readFileSync(root+'/collection.js','utf8');
const part=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const main='d0',old='d1',source='draft.d0',raw='Two lines',tap='tap.d0',arch='draft.d0.1234';
const db={[source]:raw,[tap]:{raw,stamps:[50],source,version:4},[tap+'.2']:{raw,stamps:[25],source,version:3}};
let failed=true;
const ctx={Blob,Android:{draftRevision:k=>4},generation:7,transientDrafts:new Map(),readDraft:k=>db[k],
 registrationKeys:()=>Object.keys(db),newDraftKey:()=>arch,releaseDraft(){},
 writeRecords:(values,drop)=>{if(failed)return false;Object.assign(db,values);for(const k of drop)delete db[k];return true},
 lookup:id=>({id}),visibleEntry:t=>t.id!==old,recordingId:k=>k===old?main:k,validBackup:()=>true};
vm.runInNewContext(src.match(/const dataKey=.*;/)[0]+'\n'+
 part(src,'function lyricRecord','function confirmRecords')+part(src,'function sourceVersion','function tapEditor')+
 part(src,'function detachLyrics','function pickLyrics')+part(src,'function checkSnapshot','function submitBackup')+
 part(src,'function restoreValues','let readingBackup')+part(col,'function listedRecordings','function listCount'),ctx);
assert.equal(ctx.detachLyrics(main),false);
assert.equal(db[tap].source,source);assert.equal(db[source],raw);assert.ok(!db[arch]);
failed=false;assert.ok(ctx.detachLyrics(main));
assert.equal(db[tap].source,arch);assert.equal(db[tap].version,8);
assert.equal(db[tap+'.2'].source,source);assert.equal(db[arch],raw);
assert.deepEqual(Array.from(ctx.appendListMembers([old],[main,main])),[old,main]);
assert.deepEqual(Array.from(ctx.appendRecordings([old],[main])),[old]);
assert.equal(ctx.lyricRecord('edit.d1',{raw,delta:.5}),false);
assert.equal(ctx.lyricRecord('edit.d1',{raw,delta:-10}),true);
assert.equal(ctx.lyricRecord('line.d1.1',{original:123,stamp:'00:01',text:'test'}),false);
assert.equal(ctx.lyricRecord('line.d1.1',{stamp:'00:01',text:'test'}),true);
const left={prefs:{},[source]:'x'.repeat(11*1024*1024)},right={prefs:{},lists:['z'.repeat(10*1024*1024)]};
ctx.checkSnapshot(left);ctx.checkSnapshot(right);
assert.throws(()=>ctx.checkSnapshot(ctx.restoreValues(left,right,{lists:true}),true),/20 MiB/);
ctx.checkSnapshot(ctx.restoreValues(left,right,{lists:true,edits:true}),true);
console.log('PASS transaction retry, revision binding, playlist visibility, legacy records and merged size');
