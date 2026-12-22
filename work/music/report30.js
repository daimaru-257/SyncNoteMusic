function diff30(before,after){
 // Anchor equal lines, then pair the intervening replacements in order.
 const key=r=>plain(r.text).trim(),positions=new Map(),result=[];
 after.forEach((r,i)=>{const s=key(r);if(!positions.has(s))positions.set(s,[]);positions.get(s).push(i)});
 let a=0,b=0;
 function flush(x,y){
  while(a<x||b<y)result.push([a<x?before[a++]:null,b<y?after[b++]:null]);
 }
 for(let i=0;i<before.length;i++){
  const pos=positions.get(key(before[i]))?.find(j=>j>=b);
  if(pos===undefined)continue;
  flush(i,pos);result.push([before[a++],after[b++]]);
 }
 flush(before.length,after.length);
 return result.map(([old,r])=>({old,r,kind:!old?'추가':!r?'삭제':old.start!==r.start||old.end!==r.end||old.text!==r.text?'수정':'동일'}));
}
function compare30(){
 const l=lab30,box=$('diff30');box.replaceChildren();show('ref30',l.refName);
 const changes=diff30(l.ref,l.rows),changed=changes.filter(d=>d.kind!=='동일');
 show('changes30',['추가','삭제','수정','동일'].map(k=>k+' '+changes.filter(d=>d.kind===k).length).join('   ·   '));
 show('identical30',l.same?'같은 줄 숨기기':'같은 줄 표시');
 const format=r=>r?clock(r.start,true)+(r.end!==null?' – '+clock(r.end,true):'')+'\n'+r.text:'—';
 for(const {old,r,kind} of l.same?changes:changed){
  const row=make('div','diff30','');
  row.append(make('span','',format(old)),make('span','',format(r)),make('b',kind==='동일'?'ok30':'warn30',kind+(old&&r&&old.start!==r.start?'\n'+signed30(r.start-old.start):'')));
  box.append(row);
 }
 if(!box.childElementCount)box.append(make('p','','가사와 시간이 같습니다.'));
}
function inspect30(t,d,offset,len,analysis){
 if(!d?.rows?.length)return {title:label(t),count:0,issues:d?.notes?.length?d.notes:['싱크 가사 없음'],suspect:[],missing:!d?.notes?.length};
 const report=inspectWords(d,d.adjust+offset,len,diagnose(d,offset,len)),suspect=[];
 const rows=rows30(d,offset);
 if(!len)suspect.push('곡 길이를 확인하지 못해 종료 범위를 검사하지 못했습니다.');
 rows.forEach((r,i)=>{
  if(len&&r.end>len)report.messages.push(clock(r.start,true)+'  종료 시간이 음원보다 깁니다.');
  if(!plain(r.text).trim())return;
  if(rows[i+1]&&rows[i+1].start>r.start&&rows[i+1].start-r.start<240)suspect.push(clock(r.start,true)+'  다음 줄까지 240ms 미만');
  if(analysis){
   const v=match30(r,analysis.cues);
   if(v===null||Math.abs(v-r.start)>=200)suspect.push(clock(r.start,true)+'  '+(v===null?'주변 보컬 시작점 미감지':'보컬 후보 '+clock(v,true)+' ('+signed30(v-r.start)+')')+'  '+previewText(r.text).slice(0,36));
  }
 });
 return {title:label(t),count:rows.length,issues:report.messages,suspect,review:noteFor(t)?.reviewed,analyzed:!!analysis};
}
function result30(r){return r.missing?'가사 없음':r.issues.length?'오류':r.suspect.length?'확인 필요':'통과'}
function renderReports30(){
 const l=lab30,items=l.reports,box=$('reports30'),totals=$('totals30');totals.replaceChildren();box.replaceChildren();
 for(const [name,n,cls] of [['검사한 곡',items.length,''],['오류가 있는 곡',items.filter(r=>result30(r)==='오류').length,'warn30'],['의심 구간',items.reduce((s,r)=>s+r.suspect.length,0),'warn30'],['가사 없음',items.filter(r=>r.missing).length,'']]){
  const div=make('div',cls,name);div.append(make('b','',n));totals.append(div);
 }
 for(const r of items){
  const el=make('details','report30','');el.open=items.length===1;
  el.append(make('summary',result30(r)==='통과'?'ok30':'warn30',result30(r)+'  ·  '+r.title+'  ·  '+r.count+'줄  ·  '+(r.review?'검수 완료':'미검수')+(r.analyzed?'  ·  보컬 분석 포함':'')));
  const messages=[...r.issues.map(s=>[r.missing?'안내':'오류',s]),...r.suspect.map(s=>['의심',s])];
  if(!messages.length)el.append(make('p','','검사 항목에서 문제를 찾지 못했습니다.'));
  for(const [level,msg] of messages){
   const p=make('p','',level+'  '+msg),m=/^(\d+:\d+\.\d+)/.exec(msg);
   if(m&&r.current)p.prepend(elementButton('','이동',()=>{tab30(0);seek30(parseTime(m[1]))}));
   el.append(p);
  }
  box.append(el);
 }
 $('csv30').disabled=!items.length||l.scanning;
}
function single30(){
 const l=lab30;if(l.scanning)return;
 const r=inspect30(nowTrack,{...doc,adjust:0,rows:l.rows,notes:l.rows===l.initial?doc.notes:[]},0,duration,l.analysis);
 if(l.rows!==l.initial||dirty)r.review=false;
 l.batch=false;r.current=true;l.reports=[r];renderReports30();
}
async function batch30(){
 const l=lab30;
 if(l.scanning){l.abort=true;return}
 l.batch=true;l.scanning=true;l.abort=false;l.reports=[];
 const tracks=songs.slice();$('single30').disabled=$('csv30').disabled=true;show('scan30','검사 중단');renderReports30();
 for(const t of tracks){
  if(l!==lab30)return;
  if(l.abort)break;
  try{
   let d;
   if(t.manual)d=await decodeLyrics(t.manual);
   else if(hasDemo(t))d=parseLyrics(demoLyrics(t.demo));
   else if(t.lyric)d=read30(await readLyricText(await asFile('/sub/'+t.id,t.lyric)),t.lyric);
   else if(t.format==='mp3'&&t.embedded)d=await embeddedLyrics(await asFile('/music/'+t.id,t.filename));
   const len=!d?0:hasDemo(t)?82000:await native28('duration30',{key:t.id}).catch(()=>0);
   l.reports.push(inspect30(t,d,noteFor(t)?.offset||0,len));
  }catch(e){l.reports.push({title:label(t),count:0,issues:[e.message],suspect:[]})}
  if(l!==lab30)return;
  if(l.reports.length%10===0||tracks.length<10){tip30(l.reports.length+' / '+tracks.length+'곡 검사 중');await new Promise(resolve=>setTimeout(resolve,0))}
 }
 if(l!==lab30)return;
 l.scanning=false;$('single30').disabled=false;show('scan30','보관함 일괄 검사');renderReports30();
 tip30((l.abort?'검사 중단':'검사 완료')+' · '+l.reports.length+'곡 · 저장된 가사 기준입니다. 현재 편집본은 별도로 검사하세요.');
}
function csv30(items){
 const quote=v=>'"'+String(v).replace(/^(?=\s*[=+\-@\t\r])/,"'").replaceAll('"','""')+'"';
 const rows=[['곡','결과','검수','줄 수','보컬 분석','유형','위치 및 내용']];
 for(const r of items){
  const base=[r.title,result30(r),r.review?'완료':'미검수',r.count,r.analyzed?'포함':'미포함'];
  if(!r.issues.length&&!r.suspect.length)rows.push([...base,'통과','']);
  for(const s of r.issues)rows.push([...base,r.missing?'안내':'오류',s]);
  for(const s of r.suspect)rows.push([...base,'의심',s]);
 }
 return rows.map(row=>row.map(quote).join(',')).join('\r\n');
}
function initReports30(){
 on('original30',()=>{lab30.ref=lab30.initial;lab30.refName='편집 전';compare30()});
 on('identical30',()=>{lab30.same=!lab30.same;compare30()});
 on('external30',()=>$('file30').click());
 async function compareFile(file,l){
  const d=await decodeLyrics(file);if(l!==lab30)return;
  l.ref=rows30(d);l.refName=file.name;compare30();
 }
 $('file30').onchange=async e=>{try{await compareFile(e.target.files[0],lab30)}catch(err){tip30(err.message)}e.target.value=''};
 $('archives30').onchange=async e=>{
  const name=e.target.value,l=lab30;if(!name)return;
  try{
   const data=await native28('lyrics',{key:nowTrack.id,name});
   await compareFile(new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],name),l);
  }catch(err){tip30(err.message)}
  e.target.value='';
 };
 on('single30',single30);on('scan30',batch30);
 on('csv30',async()=>{try{if(await native28('report30',{content:csv30(lab30.reports)}))tip30('CSV 보고서를 저장했습니다.')}catch(err){tip30(err.message)}});
}
