'use strict';
// Run from the Android project root with node tests/lyric-check.js.
// Optional argument is the assets directory extracted from the signed APK.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const root=process.argv[2]||'app/src/main/assets';
const f=['lyrics.js','studio.js'].map(name=>fs.readFileSync(path.join(root,name),'utf8')).join('\n');
const {parseLyrics,clock,editRow,validateLyricEdit,applyTaps,timingLines,exportTTML,layerChange,withoutSharedEnd,layersOf}=vm.runInNewContext(f+'\n;({parseLyrics,clock,editRow,validateLyricEdit,applyTaps,timingLines,exportTTML,layerChange,withoutSharedEnd,layersOf})');
const sample={"mixed.lrc":"[00:01]First <00:02>word<00:05>||번역\n[00:07]Next","mixed2.lrc":"[00:01]<00:01>First <00:02>word<00:05>||번역\n[00:07]Next"};
let repeated=0;
for(let a=1;a<=6;a++)for(let b=a+1;b<=8;b++)for(let c=a+1;c<=9;c++){
 if(c===b)continue;
 const raw='['+clock(a*1000)+']['+clock(b*1000)+']First\n['+clock(c*1000)+']Second',d=parseLyrics(raw);
 if(d.notes.length)throw Error('baseline');
 const next=validateLyricEdit(d,0,editRow(d,0,a*1000,'Written').raw,0,82000,{expected:3});
 assert.deepEqual(Array.from(next.rows,r=>r.start),[a,b,c].sort((x,y)=>x-y).map(t=>t*1000));
 assert.deepEqual(Array.from(next.rows,r=>r.text),c<b?['Written','Second','First']:['Written','First','Second']);
 repeated++;
}
let compressed=0;
for(let gap=1;gap<=30;gap++)for(let duration=100;duration<=2000;duration+=100){
 const raw='[00:01]First <'+clock(1000+gap,true)+'>second<00:05>\n[00:05]Next',d=parseLyrics(raw);
 const t=applyTaps(d,timingLines(d),[1000,1000+duration]);
 const x=validateLyricEdit(d,0,t,0,82000,{taps:2});
 const xml=exportTTML(x,0,82000);
 const time=Number(xml.match(/end="(\d+)ms"/)?.[1]);
 assert(time>0&&time<duration);
 assert(xml.includes('begin="'+time+'ms" end="'+duration+'ms"'));
 compressed++;
}
let moved=0;
for(let i=1;i<=9;i++)for(let j=0;j<=1;j++){
 const d=parseLyrics(sample[j?'mixed2.lrc':'mixed.lrc']);
 const x=validateLyricEdit(d,0,layerChange(d,0,0,withoutSharedEnd(layersOf(d.rows[0])[0],1000,5000),1000+100*i,'',5000,0,82000),0,82000,{expected:2});
 assert(x.raw.includes('<'+clock(2000+100*i,true)+'>word'));
 assert(exportTTML(x,0,82000).includes('begin="'+(1000+100*i)+'ms"'));
 moved++;
}
assert.deepEqual([repeated,compressed,moved],[139,600,18]);
console.log('PASS',repeated,'repeated tags,',compressed,'compressed timing spans,',moved,'layer shifts');

