'use strict';
// Build the report for this specific test snapshot.
const fs=require('fs');
const read=p=>fs.readFileSync(p,'utf8').trim();
const root='evidence/devices/';
const data=JSON.parse(read(root+'remaining.json'));
const passed=lines=>lines.split(/\r?\n/).filter(l=>/^(?:(?:NATIVE|\d+) )?PASS /.test(l)).length;
const logs=[];
for(const [name,p] of [['Y704 · 반복 전용 검사','Y704/loops'],['Y704 · 스테레오 AAC','Y704/codec'],['에뮬레이터 · 반복 전용 검사','Phone/loops'],['에뮬레이터 · 스테레오 AAC','Phone/codec']]){
 const line=read(root+p+'.log');
 if(!line.endsWith('DONE')||/^(FAIL|BROKEN)/m.test(line))throw Error(p);
 logs.push([name,line])
}
if(data.pending.length!==158||data.pending.filter(t=>t.status==='통과').length!==157||data.totals.Y704.fail)throw Error('Review results');
const n=fs.readdirSync(root+'Phone').filter(f=>f.endsWith('.log')).reduce((total,f)=>total+passed(read(root+'Phone/'+f)),0);
data.phone='휴대폰 에뮬레이터에서는 반복, 스테레오 AAC, 저장과 직전·최근 회귀 검사 등 '+n+'건을 통과했습니다. Y704에서 전체 기기 검사를 진행했고 에뮬레이터에서는 일부 묶음만 재검사했습니다.';
data.logs=logs;
const html=read('tests/guard/report.html.in')+'\n'+read('tests/guard/ab-body.html.in');
fs.writeFileSync(process.argv[2]||'build/SyncNote-AB.html',html.replace('__EVIDENCE__',()=>JSON.stringify(data).replaceAll('<','\\u003c')));
console.log(data.totals,data.phone);
