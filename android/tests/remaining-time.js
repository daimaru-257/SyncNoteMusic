'use strict';
// Run from the project root. Optional argument: APK assets extracted to a directory.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const folder=process.argv[2]||'app/src/main/assets';
const code=['lyrics.js','discover.js'].map(file=>fs.readFileSync(path.join(folder,file),'utf8')).join('\n');
const state={id:'d0',lengthMs:82000,time:0,queue:['d0'],byID:new Map(),speed:1,
 timerLeft:0,repeat:0,loopA:-1,round:0,autoContinue:false,sleepAfter:false,soundSettings:{},seeking:false,previewPosition:0};
const {remainingLabel,queueEstimate}=vm.runInNewContext(code+'\n;({remainingLabel,queueEstimate})',state);
function expected(ms){
 const s=Math.floor((Math.max(0,ms)+999)/1000);
 const h=Math.floor(s/3600);
 const minutes=Math.floor(s/60)%60;
 return (h?h+':'+String(minutes).padStart(2,'0'):minutes)+':'+String(s%60).padStart(2,'0');
}
let count=0;
function compare(ms){
 const position=state.lengthMs-ms,label=expected(ms);
 state.time=position;state.seeking=false;
 assert.equal(remainingLabel(position),'−'+label);
 assert.equal(queueEstimate(),'약 '+label+' 남음');
 state.time=0;state.seeking=true;state.previewPosition=position;
 assert.equal(queueEstimate(),'약 '+label+' 남음');
 count++;
}
for(let ms=0;ms<=82000;ms++)compare(ms);
state.lengthMs=7200001;
for(const ms of [-1,3599999,3600000,3600001,7199999,7200000,7200001])compare(ms);
state.seeking=false;state.lengthMs=82000;state.time=18450;
state.speed=1.5;
assert.equal(queueEstimate(),'약 0:43 남음');
assert.equal(remainingLabel(state.time),'−1:04');
state.speed=1;state.timerLeft=1;
assert.equal(queueEstimate(),'취침까지 0:01');
state.timerLeft=0;state.loopA=0;
assert.equal(queueEstimate(),'구간 반복 중');
console.log('PASS',count,'countdown positions, preview, speed, timer and loop policies');
