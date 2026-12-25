'use strict';
// Run with node tests/cue-overlap.js from the Android source directory.
// Compare the sweep against every earlier cue, including other voices.
const fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('app/src/main/assets/lyrics.js','utf8');
const check=vm.runInNewContext(src+'\ncheckCueMoves');
let seed=368,n=0;
function sample(k){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed%k}
for(let iteration=0;iteration<10000;iteration++){
 const rows=[],moves=[];
 let start=1000;
 for(let i=0,count=3+sample(18);i<count;i++){
  start+=1+sample(500);
  const end=sample(4)?start+1+sample(2000):null;
  const changed=start+sample(500)-250;
  rows.push({start,end,text:['A: First','B: Second','Solo'][sample(3)]});
  moves.push({start:changed,end:end==null?null:changed+end-start});
 }
 const expected=rows.some((r,i)=>rows.slice(0,i).some((p,j)=>r.text===p.text&&(moves[j].start>=moves[i].start||p.end!=null&&p.end<=r.start&&moves[j].end>moves[i].start)));
 let rejected=false;
 try{check(rows,(_,i)=>moves[i])}catch(e){if(!e.message.includes('겹치'))throw e;rejected=true}
 if(rejected!==expected)throw Error(JSON.stringify({rows,moves,expected}));
 if(rejected)n++;
}
console.log('compared 10000 groups, blocked '+n+', allowed '+(10000-n));
