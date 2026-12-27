'use strict';
// Run node tests/records432.js [path to extracted APK assets].
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path=process.argv[2]||'app/src/main/assets';
const src=fs.readFileSync(path+'/mobile.js','utf8');
const block=(from,to)=>src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from)));
const ctx={window:{Android:{}},Android:{draftKeys:()=>'["draft.d0.7","draft.d1"]',lastDraft:()=>'{"key":"tap.d0"}'},
 recordKeys:()=>['edit.d0','tap.d2'],transientDrafts:new Map(),sheetType:'backup',retrySlot:false,backupJob:null,pendingRestore:null,rollback:null,
 $:()=>({querySelectorAll:()=>[],append(){}}),when:String,node:()=>null,calls:[],send:(op,p)=>ctx.calls.push({op,...p})};
vm.runInNewContext(src.match(/const dataKey=.*;/)[0]+'\n'+
 block('function lyricRecord','function confirmRecords')+block('function registrationKeys','function clearDrafts')+
 block('let readingBackup','function offerRestore'),ctx);
const accept=(key,v)=>ctx.acceptRecord(key,JSON.stringify(v));
assert.deepEqual(Array.from(ctx.registrationKeys('d0')).sort(),['draft.d0.7','edit.d0','tap.d0']);
assert.equal(accept('tap.d0',{raw:'line'}),false);
assert.equal(accept('tap.d0',{raw:'line',stamps:[5],source:'draft.d1'}),false);
assert.equal(accept('tap.d0',{raw:'line',stamps:[5],source:'draft.d0.42',version:4}),true);
assert.equal(accept('tap.d0',{raw:'line',stamps:[5,3]}),false);
assert.equal(accept('line.d1.2',{text:1,stamp:'x'}),false);
assert.equal(accept('words.d1.2',{original:'a',stamps:[null]}),false);
assert.equal(ctx.normalizeEdits({'edit.d0':{raw:'old'}})['edit.d0'].delta,0);
assert.equal(ctx.normalizeEdits({'edit.d0':{raw:'now',delta:-12}})['edit.d0'].delta,-12);
ctx.requestBackup(0,10);ctx.requestBackup(1,9);assert.equal(ctx.calls.length,1);
assert.equal(ctx.calls[0].date,10);assert.ok(ctx.calls[0].ticket);
console.log('PASS draft formats, legacy offset, checkpoint enumeration and restore request gating');
