'use strict';
const $=id=>document.getElementById(id);
const send=(op,args={})=>window.Android.post(JSON.stringify({op,...args}));
const node=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
const click=(id,fn)=>$(id).onclick=fn;
function btn(name,fn,icon,cls=''){
 const el=node('button',cls,name);el.onclick=fn;if(icon)el.prepend(svg(icon));return el;
}
function iconBtn(icon,label,fn){const b=btn('',fn,icon);b.setAttribute('aria-label',label);return b}
function icon(el,name,alt){
 if(el.dataset.icon!==name){
  const before=el.dataset.icon;
  el.replaceChildren(svg(name,el.id==='miniPlay'&&name==='pause'?'miniPause':name));el.dataset.icon=name;
  if(before&&el.matches('#play,#miniPlay'))animatePlaybackIcon(el,name);
 }
 if(alt)el.setAttribute('aria-label',alt);
}
for(const b of document.querySelectorAll('[data-i]'))b.prepend(svg(b.dataset.i,b.id==='miniNext'?'miniNext':b.dataset.i));
const short=t=>Math.floor(t/60000)+':'+pad(Math.floor(t/1000)%60);
const loopTime=ms=>short(ms)+'.'+String(Math.floor(ms)%1000).padStart(3,'0');
const pref=(key,base)=>{try{return JSON.parse(recordValue(key))??base}catch{return base}};
// A new install imports legacy values exactly once. Replay the committed
// snapshot before constructing any in-memory lists, preferences or lyrics.
const durable=typeof window.Android?.readRecords==='function';
let generation=0,replayedRecords=false,isolatedCount=0;
// Android reads committed data from SQLite. The browser copy is only an
// import source. Editor changes do not require a second Web Storage quota.
const nativeRecords=durable&&typeof Android.migrateRecords==='function';
const committed=new Map();
function recordValue(k){return nativeRecords&&dataKey.test(k)?committed.get(k)??null:localStorage.getItem(k)}
function recordKeys(){return nativeRecords?[...committed.keys()]:Object.keys(localStorage)}
// Validate the same lyric record at migration, edit, export and import.
function lyricRecord(k,x){
 const numeric=a=>Array.isArray(a)&&a.every(n=>Number.isSafeInteger(n)&&n>=0);
 if(k.startsWith('draft.'))return typeof x==='string';
 if(k.startsWith('edit.'))return typeof x?.raw==='string'&&(x.delta===undefined||Number.isSafeInteger(x.delta));
 if(k.startsWith('tap.')){
  if(typeof x?.raw!=='string'||!numeric(x.stamps)||x.stamps.some((v,i)=>i&&v<=x.stamps[i-1]))return false;
  if(x.editBase!==undefined&&typeof x.editBase!=='string'||x.editOffset!==undefined&&!Number.isSafeInteger(x.editOffset))return false;
  if(x.autoSource!==undefined&&typeof x.autoSource!=='boolean')return false;
  if(x.count!==undefined&&(!Number.isSafeInteger(x.count)||x.count<x.stamps.length))return false;
  const base='draft.'+k.split('.')[1];
  if(x.source!=null&&(typeof x.source!=='string'||!dataKey.test(x.source)||x.source!==base&&!x.source.startsWith(base+'.')))return false;
  return x.version==null||Number.isSafeInteger(x.version)
 }
 if(/^(line|words)\./.test(k)){
  // Older rows can lack an anchor. Any anchor fields they do carry must
  // still be usable by the draft list, fallback reader and edit screen.
  if(!x||typeof x!=='object'||Array.isArray(x)||
    (x.original!==undefined&&typeof x.original!=='string')||
    ['start','shift','copies','occurrence','updated'].some(field=>x[field]!==undefined&&!Number.isSafeInteger(x[field])))return false;
  if(x?.format!==undefined&&(!['lrc','srt','vtt'].includes(x.format)||typeof x.original!=='string'||
    !Number.isSafeInteger(x.start)||!Number.isSafeInteger(x.shift)||!Number.isSafeInteger(x.copies)||
    !Number.isSafeInteger(x.occurrence)||x.occurrence<0||x.occurrence>=x.copies||!Number.isSafeInteger(x.updated)))return false;
  return k.startsWith('words.')?typeof x?.original==='string'&&numeric(x.stamps):typeof x?.text==='string'&&typeof x.stamp==='string'
 }
 return true
}
function normalizeEdits(records){
 for(const [key,x] of Object.entries(records))if(key.startsWith('edit.')&&typeof x?.raw==='string'&&x.delta===undefined)records[key]={...x,delta:0};
 return records
}
function acceptRecord(k,v){
 if(!dataKey.test(k)||typeof v!=='string'||k.length>100)return false;
 try{
  const x=JSON.parse(v);
  if(!lyricRecord(k,x))return false;
  if(k==='lists')return Array.isArray(x)&&x.every(l=>typeof l?.name==='string'&&Array.isArray(l.ids)&&l.ids.every(id=>typeof id==='string'));
  if(k==='likes'||k==='rules')return Array.isArray(x);
  if(k==='demo')return typeof x==='boolean';
  if(['prefs','marks','trims','labels','routes','lyricStyles','audioPrefs','libraryView'].includes(k))return x&&typeof x==='object'&&!Array.isArray(x);
  return x!=null
 }catch{return false}
}
function confirmRecords(changes){
 if(!durable)return;
 const next=Android.commitRecords(generation,JSON.stringify(changes));
 if(next!==generation+1)throw Error('commit failed');
 generation=next
}
function hydrateRecords(){
 if(!durable)return;
 try{
  const state=JSON.parse(Android.readRecords());
  generation=state.revision;
  const old=Object.keys(localStorage).filter(k=>dataKey.test(k));
  const initial=!generation,source=initial?Object.fromEntries(old.map(k=>[k,localStorage.getItem(k)])):state.values;
  const clean={},bad={};
  for(const [k,v] of Object.entries(source)){
   if(acceptRecord(k,v))clean[k]=v;else bad[k]=v
  }
  isolatedCount=Object.keys(bad).length;
  if(initial||isolatedCount){
   if(nativeRecords){
    const next=Android.migrateRecords(generation,JSON.stringify(initial?clean:{}),JSON.stringify(bad));
    if(next!==generation+1)throw Error('migration');
    generation=next
   }else{
    for(const [k,v] of Object.entries(bad))localStorage.setItem('isolated.'+k,v);
    confirmRecords({...clean,...Object.fromEntries(Object.keys(bad).map(k=>[k,null]))})
   }
  }
  const entries=Object.entries(clean);
  if(nativeRecords){
   committed.clear();for(const [k,v] of entries)committed.set(k,v);
   replayedRecords=initial||isolatedCount>0||Number(localStorage.getItem('snapshotRevision'))!==generation;
   for(const k of old)localStorage.removeItem(k);
   return
  }
  replayedRecords=old.length!==entries.length||entries.some(([k,v])=>localStorage.getItem(k)!==v);
  // Free space before restoring changed records, including deletions.
  for(const k of old)if(clean[k]!==localStorage.getItem(k))localStorage.removeItem(k);
  for(const [k,v] of entries)if(localStorage.getItem(k)!==v)localStorage.setItem(k,v)
 }catch(e){
  $('busy').hidden=false;$('busy').textContent='저장된 내용을 불러올 수 없습니다. 기기 여유 공간을 확인한 뒤 앱을 다시 열어 주세요.';
  throw e
 }
}
function writeRecords(values,remove=[],notify=true,restamp=[]){
 const before=new Map(),changes={};
 try{
  for(const [k,v] of Object.entries(values))if(dataKey.test(k)&&!lyricRecord(k,v))throw Error('invalid draft');
  const drop=remove.map(k=>[k,null]),put=Object.entries(values).map(([k,v])=>[k,JSON.stringify(v)]);
  if(nativeRecords){
   const delta={};
   for(const [k,v] of [...drop,...put]){
    if(!dataKey.test(k)){
     if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);
     continue
    }
    if(v==null||recordValue(k)!==v||transientDrafts.has(k)||restamp.includes(k))delta[k]=v
   }
   if(Object.keys(delta).length){
    confirmRecords(delta);
    for(const [k,v] of Object.entries(delta))if(v===null)committed.delete(k);else committed.set(k,v);
    if(notify)scheduleBackup()
   }
   return true
  }
  // On a normal edit, do not touch the source draft if the first write fails.
  const rows=notify?[...put,...drop]:[...drop,...put];
  for(const [k,v] of rows){
   const prior=localStorage.getItem(k);
   if(prior===v)continue;
   if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);
   if(!before.has(k))before.set(k,prior);
   if(dataKey.test(k))changes[k]=v
  }
  if(Object.keys(changes).length)confirmRecords(changes);
 }catch{
  try{
   for(const [k,v] of before)if(v===null)localStorage.removeItem(k);
   for(const [k,v] of before)if(v!==null)localStorage.setItem(k,v)
  }catch{}
  toast('저장하지 못했습니다. 여유 공간을 확인하고 다시 시도하세요.');return false
 }
 if(notify&&before.size)scheduleBackup();
 return true
}
function store(key,value){
 const ok=writeRecords({[key]:value});
 if(!ok&&key==='prefs'&&value===prefs){
  const previous=pref('prefs',null);
  if(previous){
   for(const field of Object.keys(prefs))if(!(field in previous))delete prefs[field];
   Object.assign(prefs,previous)
  }
 }
 return ok
}
let round=0,sleepAfter=false,hiddenLine=-1,revealed=false;
const queueHistory=[];
function rememberQueue(){
 if(!queue.length)return;
 queueHistory.push({queue:queue.slice(),linear:linear.slice(),shuffled});
 if(queueHistory.length>10)queueHistory.shift();
}
function undoQueue(){
 const old=queueHistory.pop();if(!old)return;
 // Restore the current registration in the recording's original slot.
 const restore=keys=>{
  const items=playbackKeys(keys,id);
  if(!id)return items;
  const same=k=>recordingId(k)===recordingId(id);
  const at=items.includes(id)?items.indexOf(id):items.findIndex(same);
  if(at<0)return [id,...items];
  return items.flatMap((k,i)=>i===at?[id]:same(k)?[]:[k]);
 };
 queue=restore(old.queue);
 shuffled=old.shuffled;
 linear=shuffled?restore(old.linear):queue.slice();
 send('queue',{queue,linear:shuffled?linear:[],shuffled});
 $('shuffle').classList.toggle('on',shuffled);miniState();openQueue();toast('이전 대기열로 되돌렸습니다.');
}
function validSet(v){
 return !!v&&typeof v.name==='string'&&v.name.length<=48&&
  ['a','b','count','lead','gap','step','base'].every(k=>Number.isSafeInteger(v[k])&&v[k]>=0)&&
  v.b-v.a>=300&&v.b<=2147483647&&v.count<=99&&v.lead<=10&&v.gap<=30&&v.step<=25&&v.base>=50&&v.base<=200;
}
const drills=()=>pref('sets.'+id,[]).filter(validSet);
const drillLabel=v=>clock(v.a,true)+' – '+clock(v.b,true)+'  ·  '+(v.count?v.count+'회':'무한')+'  ·  '+v.base/100+'×';
function trainingList(){
 const key='sets.'+id,items=drills(),box=sheet('구간 프리셋','sets');
 if(round)action(box,'진행 중인 연습 종료','pause',()=>{send('endPractice');closeSheet()});
 action(box,'새 구간 설정','add',()=>training());
 if(doc.rows.length)action(box,'가사에서 구간 선택','words',()=>lineLoop());
 if(!items.length)box.append(node('p','','연습할 부분에 이름을 붙여 저장하세요. 곡마다 여러 구간을 따로 불러올 수 있습니다.'));
 for(const [i,v] of items.entries()){
  const row=node('div','row'),b=btn('',()=>training(v,i),null,'track');
  b.append(desc(v.name,drillLabel(v)));
  row.append(b,iconBtn('play','바로 연습',()=>startTraining(v)),iconBtn('trash','구간 삭제',()=>confirmSheet(v.name+' 구간을 삭제할까요?',()=>{
   if(store(key,items.filter((x,n)=>n!==i)))trainingList();
  })));box.append(row);
 }
}
function startTraining(v){
 if(!validSet(v)||v.b>lengthMs)return toast('곡 길이 안에서 0.3초 이상의 구간을 선택하세요.');
 if(song.missing)return reconnect(song);
 closeSheet();chooseView('player');changeMode(doc.rows.length?'lyric':'cover');send('train',{...v,id});
}
function training(seed={},index=-1){
 if(!lengthMs)return toast('곡 길이를 먼저 확인해 주세요.');
 const a=loopA>=0?loopA:clamp(Math.round(time),0,Math.max(0,lengthMs-3000));
 const v={a,b:loopB>a?loopB:Math.min(lengthMs,a+15000),lead:3,count:3,gap:2,step:0,base:Math.round(speed*100),name:'',...seed};
 const box=sheet(index<0?'구간 연습':'구간 연습 편집','training');
 const name=node('input');name.placeholder='구간 이름 · 예) 첫 후렴';name.maxLength=48;name.value=v.name;name.setAttribute('aria-label','구간 이름');box.append(name);
 const times=node('div','drillGrid'),fields={};box.append(times);
 for(const [k,title] of [['a','A 시작'],['b','B 끝']]){
  const field=fields[k]=node('input'),panel=node('div');field.value=clock(v[k],true);field.setAttribute('aria-label',title);
  panel.append(node('h3','',title),field);group(panel).append(btn('현재 시각',()=>{field.value=clock(time,true)}));times.append(panel);
 }
 const opts=node('div','drillGrid'),summary=node('p','drillInfo');box.append(opts,summary);
 function update(){
  const last=v.step?Math.min(200,v.base+v.step*((v.count||1000)-1)):v.base;
  summary.textContent=(v.count?v.count+'회 후 정지':'무한 반복')+'  ·  '+v.base/100+'× → '+last/100+'×   ·  최대 2×';
 }
 for(const [key,title,choices,suffix] of [
  ['lead','시작 전',[0,1,2,3,5,10],'초'],['count','총 재생 횟수',[1,2,3,4,5,8,10,20,50,99,0],'회'],
  ['gap','반복 사이 휴식',[0,1,2,3,5,10,15,30],'초'],['base','시작 속도',[50,60,70,75,80,85,90,95,100,110,125,150,175,200],'×'],
  ['step','매회 속도 증가',[0,5,10,15,20,25],'×']
 ]){
  const label=node('label'),field=node('select');field.setAttribute('aria-label',title);
  for(const n of new Set([...choices,v[key]]))field.append(new Option(n===0?(key==='count'?'무한':'없음'):(key==='step'?'+':'')+(suffix==='×'?n/100:n)+suffix,n));
  field.value=v[key];field.onchange=()=>{v[key]=+field.value;update()};label.append(node('h3','',title),field);opts.append(label);
 }
 update();
 const read=()=>({...v,name:name.value.trim()||'구간 '+(index<0?drills().length+1:index+1),a:parseTime(fields.a.value),b:parseTime(fields.b.value)});
 const buttons=group(box);
 buttons.append(btn('프리셋 저장',()=>{
  const value=read();if(!validSet(value)||value.b>lengthMs)return toast('시작과 끝 시각을 확인하세요. 최소 0.3초입니다.');
  const list=drills();if(index<0)list.push(value);else list[index]=value;
  if(store('sets.'+id,list))trainingList();
 },'save'),btn('연습 시작',()=>startTraining(read()),'play','accent'));
 action(box,'저장한 구간 보기','list',trainingList);
}
function maskLine(i=currentRow()){
 if(!doc.rows[i])return toast('가사 줄을 다시 선택하세요.');
 const session=lyricSession();
 if(!doc.rows.length)return toast('가사를 먼저 연결하세요.');
 const box=sheet('가사 한 줄 가리기','mask');
 lineChoice(box,i,maskLine);box.append(node('p','',rowText(doc.rows[i])));
 action(box,'이 줄 가리기','words',()=>{
  if(!checkLyricSession(session))return;
  hiddenLine=i;revealed=false;closeSheet();chooseView('player');changeMode('lyric');renderLines();seekLyric(doc.rows[i]);
 });
 if(hiddenLine>=0)action(box,'가리기 해제','close',()=>{hiddenLine=-1;revealed=false;renderLines();paint(true);closeSheet()});
 box.append(node('p','','가린 줄을 누르면 원문이 보입니다. 다시 누르면 가려집니다. 곡을 바꾸거나 가사를 편집하면 해제됩니다.'));
}
const markTime=m=>typeof m==='number'?m:m.at;
function validMark(m){
 return Number.isSafeInteger(m)&&m>=0||!!m&&Number.isSafeInteger(m.at)&&m.at>=0&&typeof m.name==='string'&&m.name.length<=60&&typeof m.note==='string'&&m.note.length<=600;
}
function saveMarks(list){
 const next={...marks,[id]:list};
 if(store('marks',next)){marks[id]=list;bookmarks()}
}
function editBookmark(at,index=-1){
 const list=marks[id]||[],old=list[index],box=sheet('북마크 · '+clock(at,true),'mark');
 const title=node('input'),note=node('textarea');title.value=old?.name||'';note.value=old?.note||'';
 title.maxLength=60;title.placeholder='이름';note.maxLength=600;note.placeholder='메모를 입력하세요';note.style.height='110px';
 box.append(node('h3','','이름'),title,node('h3','','메모'),note);
 group(box).append(btn('취소',bookmarks),btn('저장',()=>{
  const next=list.slice();next[index<0?list.length:index]={at,name:title.value.trim(),note:note.value.trim()};
  saveMarks(next.sort((a,b)=>markTime(a)-markTime(b)));
 },'save','accent'));
}
function validPractice(p){
 return !!p&&Number.isFinite(p.speed)&&p.speed>=.5&&p.speed<=2&&[0,1,2].includes(p.repeat)&&Number.isSafeInteger(p.a)&&Number.isSafeInteger(p.b)&&
  (p.a===-1&&p.b===-1||p.a>=0&&p.b-p.a>=300&&p.b<=2147483647);
}
function practice(){
 const key='practice.'+id,old=pref(key,null),current={speed,repeat,a:loopA,b:loopB};
 const box=sheet('곡별 연습 설정','practice');
 const label=p=>Number(p.speed.toFixed(2))+'×  ·  '+['반복 끔','전체 반복','한 곡 반복'][p.repeat]+'  ·  '+(p.a<0?'구간 없음':clock(p.a,true)+' – '+clock(p.b,true));
 box.append(node('h3','',song.title),node('p','','현재  '+label(current)));
 group(box).append(btn('구간 연습',()=>training(),'play','accent'),btn('프리셋 '+drills().length,trainingList,'list'));
 if(round)action(box,'진행 중인 연습 종료','pause',()=>{send('endPractice');closeSheet()});
 if(doc.rows.length)action(box,'가사 한 줄 가리기','words',()=>maskLine());
 if(validPractice(old)){
  box.append(node('h3','','이 곡에 저장한 설정'),node('p','',label(old)));
  action(box,'저장한 설정 적용','play',()=>{
   if(old.b>lengthMs)return toast('저장한 구간이 곡 길이를 벗어납니다.');
   send('practice',{id,speed:old.speed,repeat:old.repeat,a:old.a,b:old.b});closeSheet();
  });
  action(box,'저장한 설정 삭제','trash',()=>{forget(key);practice()});
 }
 action(box,old?'현재 설정으로 덮어쓰기':'현재 설정 저장','save',()=>{if(validPractice(current)&&store(key,current)){practice();toast('이 곡의 연습 설정을 저장했습니다.')}});
 if(doc.rows.length)action(box,'가사에서 반복 구간 선택','repeat',()=>lineLoop());
 box.append(node('p','','자동으로 적용되지 않습니다. 설정을 불러오면 재생 속도와 반복 방식이 바뀌고 저장한 구간이 있으면 시작점으로 이동합니다.'));
}
const withPart=(s,part)=>(part?part+': ':'')+s.replace(duetTag,'');
function splitSuggestion(text,start){
 const [body,...translation]=text.replace(duetTag,'').split('||');
 const end=endMarker(body,start);
 const main=end?body.trimEnd().slice(0,-end.length).trimEnd():body;
 // Slice at a source boundary. Joining tokens with spaces changes timed
 // Korean and Japanese text that had no spaces between syllables.
 const cuts=new Set();
 for(const m of main.matchAll(/\s+(?=\S)|(?=<\d+:\d+)/g)){
  const pos=m.index+m[0].length;
  if(pos>0&&pos<main.length)cuts.add(pos);
 }
 let pos;
 if(cuts.size)pos=[...cuts][Math.floor(cuts.size/2)];
 else{
  const parts=lyricUnits(main.replace(wordPattern,''));
  pos=main.length-parts.slice(Math.ceil(parts.length/2)).join('').length;
 }
 let left=main.slice(0,pos).trimEnd(),right=main.slice(pos).trimStart();
 // A shared end belongs to the complete cue. Leaving it in an auxiliary
 // layer of the front half makes that half extend beyond the split.
 if(translation.length)left+='||'+translation.map(s=>withoutSharedEnd(s,start,markerTime(body,start))).join('||');
 return [left,right+end];
}
function joinTexts(first,second,reading=false){
 const a=partOf(first),b=partOf(second);
 if(a!==b)throw Error('같은 파트끼리 합칠 수 있습니다.');
 const left=layersOf({text:first},reading),right=layersOf({text:second},reading);
 return withPart(packLayers(left.map((s,i)=>[s,right[i]].filter(Boolean).join(' ')),reading),a);
}
function mergeCueText(first,second,following,reading){
 if(!first.until&&!second.until)return joinTexts(first.text,second.text,reading);
 if(partOf(first.text)!==partOf(second.text))throw Error('같은 파트끼리 합칠 수 있습니다.');
 const parts=r=>layersOf(r,reading).map(t=>withoutSharedEnd(t,r.start,r.until));
 const left=parts(first),right=parts(second);
 const body=left.map((a,i)=>{
  const b=right[i];
  if(!b)return a;
  const when=firstStamp(b,second.start);
  if(when<second.start)throw Error('둘째 줄의 단어 시각을 확인하세요.');
  const gap=a&&first.until&&first.until<when?'<'+clock(first.until,true)+'>':'';
  const anchor=Number.isFinite(firstStamp(b,NaN))?'':'<'+clock(second.start,true)+'>';
  return (a?a+' ':'')+gap+anchor+b;
 });
 const stop=second.until??following?.start;
 if(stop!=null)body[0]+='<'+clock(Math.max(first.until||0,stop),true)+'>';
 return withPart(packLayers(body,reading),partOf(first.text));
}
function blockIncompleteConversion(session,box){
 const missed=doc.skippedCues;
 if(!missed?.length)return false;
 const panel=box||sheet('자막 시간 확인','subtitleWarning');
 const numbers=missed.slice(0,12).map(n=>n+'번째').join(', ')+(missed.length>12?' 외':'');
 panel.append(node('p','',numbers+' 자막에 시간 오류가 있습니다. 자막 '+missed.length+'개가 빠질 수 있어 변환을 멈췄습니다. 원문을 수정한 뒤 다시 시도하세요.'));
 action(panel,'원문 수정','pen',()=>{if(checkLyricSession(session))rawEditor(doc.cueSources[missed[0]-1])});
 action(panel,'취소','left',closeSheet);
 return true
}
function editSubtitleRow(i,open,session){
 if(!sameLyrics(session)||!doc.sub){openEditor();return toast('가사가 바뀌어 변환하지 않았습니다. 새 가사에서 다시 선택하세요.')}
 const raw=editableSubtitles(doc);
 // Folding simultaneous bilingual lines can change the logical row count.
 const rows=parseLyrics(raw).rows;
 const selected=rows.findIndex(r=>r.src<=i&&i<r.src+(r.parts?.length||1));
 if(selected<0)return toast('선택한 줄을 변환할 수 없습니다.');
 if(setEdit(raw,delta,{converted:true}))open(selected);
}
function structure(i=currentRow()){
 if(!doc.rows[i])return toast('가사 줄을 다시 선택하세요.');
 if(!doc.rows.length)return toast('시간 정보가 있는 가사를 먼저 연결하세요.');
 const sourceSession=lyricSession();
 if(doc.sub&&blockIncompleteConversion(sourceSession))return;
 if(doc.sub)return confirmSheet('줄 편집을 위해 앱 편집본을 LRC로 변환할까요? 자막 서식은 편집 이력에서 복원할 수 있습니다.',()=>{
  editSubtitleRow(i,structure,sourceSession);
 });
 const r=doc.rows[i],next=doc.rows[i+1],part=partOf(r.text),shift=doc.adjust+delta;
 const session=lyricSession(),box=sheet('듀엣 · 줄 나누기와 합치기','structure');lineChoice(box,i,structure);
 const save=changes=>{
  if(!checkLyricSession(session))return;
  let expected=doc.rows.length;
  for(const rows of changes.values())expected+=rows.length-1;
  if(setEdit(rewriteLines(doc,changes),delta,{session,expected})){seekLyric(r);structure(Math.min(i,doc.rows.length-1))}
 };
 box.append(node('h3','','이 줄의 듀엣 파트'));
 const voices=group(box);
 for(const [p,label] of [['','없음'],['A','A'],['B','B'],['AB','함께']]){
  const button=btn(label,()=>{if(part!==p)save(new Map([[i,[{start:r.start,text:withPart(r.text,p)}]]]))});
  button.classList.toggle('accent',p===part);button.setAttribute('aria-pressed',part===p);voices.append(button);
 }
 const [first,second]=splitSuggestion(r.text,r.start),limit=Math.min(r.until??followingRow(doc,i)?.start??Infinity,lengthMs?lengthMs-shift:Infinity);
 const suggest=second.match(/^<(\d+:[\d.,:]+)>/);
 const mid=suggest?parseTime(suggest[1]):Math.floor((r.start+(isFinite(limit)?limit:r.start+4000))/2);
 const field=(title,value)=>{const n=node('input');n.setAttribute('aria-label',title);n.value=value;box.append(node('h3','',title),n);return n};
 const left=field('앞줄',first),right=field('뒷줄',second),stamp=field('뒷줄 시작 시각',clock(mid+shift,true));
 const buttons=group(box);
 buttons.append(btn('현재 시각',()=>{stamp.value=clock(captureLyricTime(),true)}),btn('두 줄로 나누기',()=>{
  const at=sourceTime(parseTime(stamp.value));
  if(!(at>r.start&&at<limit))return toast('현재 줄과 다음 줄 사이의 시각을 입력하세요.');
  const texts=[left.value.trim(),right.value.trim()];
  if(texts.some(s=>!plain(s.split('||')[0]).trim()))return toast('앞줄과 뒷줄에 가사를 입력하세요.');
  const rows=texts.map((s,n)=>({start:n?at:r.start,text:withPart(s,part)}));
  if(rows.some((v,n)=>[...v.text.matchAll(wordPattern)].some(m=>parseTime(m[1])<v.start||parseTime(m[1])>(n?limit:at))))return toast('단어 시각과 나눌 위치를 확인하세요.');
  if(r.until!=null){
   const front=rows[0].text.split('||');
   front[0]=withoutSharedEnd(front[0],r.start,at)+'<'+clock(at,true)+'>';
   rows[0].text=front.join('||');
  }
  save(new Map([[i,rows]]));
 },null,'accent'));
 if(next&&next.start>r.start){
  box.append(node('h3','','다음 줄 · '+lineText(next.text)));
  action(box,'원래 줄과 다음 줄 합치기','add',()=>{
   try{
    const text=mergeCueText(r,next,followingRow(doc,i+1),twoLineReading());
    confirmSheet('두 줄을 첫 줄의 시각에 합칠까요?\n'+plain(text),()=>save(new Map([[i,[{start:r.start,text}]],[i+1,[]]])));
   }catch(e){toast(e.message)}
  });
 }
 action(box,'싱크 편집으로 돌아가기','left',openEditor);
}
let waveRequest=0,waveView=null;
const currentRow=()=>clamp(active<0?Math.max(0,activeIndex(doc.rows,sourceTime(displayTime(time)))):active,0,doc.rows.length-1);
function lineChoice(box,index,change){
 const session=lyricSession(),onChange=n=>{if(checkLyricSession(session)&&doc.rows[n])change(n)};
 const row=group(box);
 const left=iconBtn('left','이전 줄',()=>onChange(index-1)),right=iconBtn('right','다음 줄',()=>onChange(index+1));
 left.disabled=index<=0;right.disabled=index>=doc.rows.length-1;
 const select=node('select','linePicker');select.setAttribute('aria-label','가사 줄 선택');
 doc.rows.forEach((r,i)=>select.append(new Option((i+1)+'  '+lineText(r.text),i)));
 select.value=index;select.onchange=()=>onChange(+select.value);row.append(left,select,right);
}
function waveform(index=currentRow(),span=8000){
 if(!doc.rows[index])return toast('가사 줄을 다시 선택하세요.');
 if(!loaded||!doc.rows.length||!lengthMs)return toast('음원과 시간 정보가 있는 가사를 먼저 불러오세요.');
 const session=lyricSession(),box=sheet('파형 싱크','wave'),r=doc.rows[index],original=r.start+doc.adjust+delta;
 const [min,max]=dragLimits(doc,index,delta,lengthMs);
 if(max<min){box.append(node('p','','앞뒤 줄의 시간이 겹칩니다. 먼저 줄을 직접 편집하세요.'));action(box,'줄 편집','pen',()=>editLine(index));return}
 const w=waveView={index,frame:Math.min(lengthMs,span),target:clamp(original,min,max),min,max};
 lineChoice(box,index,i=>waveform(i,span));
 const badge=node('div','waveStats'),stamp=node('b'),diff=node('span');
 badge.append(stamp,diff);box.append(badge);
 const zone=node('div','waveZone'),canvas=node('canvas'),msg=node('span','waveMessage');
 canvas.setAttribute('aria-label','파형에서 줄 시작 시각 조절');canvas.setAttribute('role','slider');canvas.tabIndex=0;
 zone.append(canvas,msg);box.append(zone);
 function paintWave(){
  if(w!==waveView||sheetType!=='wave')return;
  const width=canvas.clientWidth,height=canvas.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1);
  if(!width||!height)return;
  if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){
   canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)
  }
  const ctx=canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
  const x=ms=>(ms-w.start)*width/w.frame;
  ctx.fillStyle='#ffffff19';ctx.font='11px system-ui';ctx.textAlign='center';
  const step=w.frame<=250?50:w.frame<=500?100:w.frame<=1000?200:w.frame<=2000?500:w.frame<=4500?500:w.frame<=9000?1000:2000;
  for(let n=Math.ceil(w.start/step)*step;n<=w.start+w.frame;n+=step){
   ctx.fillStyle='#ffffff19';ctx.fillRect(x(n),8,1,height-28);
   if(x(n)>17&&x(n)<width-17){ctx.fillStyle='#c6c7db';ctx.fillText(w.frame<=2000?(n/1000).toFixed(2):short(n)+(n%1000?'.5':''),x(n),height-6)}
  }
  const mid=(height-20)*.5;
  if(w.samples){
   const bins=w.samples,top=Math.max(1,...bins);
   for(let col=0;col<width;col+=3){
    const start=Math.floor(col*bins.length/width),end=Math.ceil((col+3)*bins.length/width);
    let peak=0;for(let j=start;j<end&&j<bins.length;j++)peak=Math.max(peak,bins[j]);
    const h=Math.max(1,Math.sqrt(peak/top)*(mid-12));
    ctx.fillStyle=col<x(w.target)?'#888cae':'#ffe4db';
    ctx.fillRect(col,mid-h,2,h*2);
   }
  }
  ctx.fillStyle='#07071188';ctx.fillRect(0,0,clamp(x(min),0,width),height-20);
  ctx.fillRect(clamp(x(max),0,width),0,Math.max(0,width-x(max)),height-20);
  ctx.fillStyle='#78e6d2';ctx.fillRect(x(displayTime(time)),5,2,height-25);
  const pos=clamp(x(w.target),1,width-1);
  ctx.fillStyle='#ff696f';ctx.fillRect(pos-1,0,2,height-19);
  ctx.beginPath();ctx.moveTo(pos-8,0);ctx.lineTo(pos+8,0);ctx.lineTo(pos,12);ctx.fill();
 }
 w.paint=paintWave;
 function load(){
  w.start=clamp(Math.round(w.target-w.frame*.4),0,lengthMs-w.frame);
  w.samples=null;w.request=++waveRequest;msg.textContent='음원 분석 중…';
  paintWave();send('wave',{id,request:w.request,start:w.start,span:w.frame});
 }
 w.show=values=>{w.samples=values;msg.textContent=values?'':'파형을 읽을 수 없습니다. 시간 조절은 가능합니다.';paintWave()};
 function place(ms){
  w.target=clamp(Math.round(ms),min,max);stamp.textContent=clock(w.target,true);diff.textContent=signed(w.target-original);
  canvas.setAttribute('aria-valuenow',w.target);canvas.setAttribute('aria-valuemin',min);canvas.setAttribute('aria-valuemax',max);
  if(w.start==null||w.target<w.start||w.target>w.start+w.frame)load();else paintWave();
 }
 const move=e=>{const rect=canvas.getBoundingClientRect();place(w.start+clamp((e.clientX-rect.left)/rect.width,0,1)*w.frame)};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);move(e)};
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))move(e)};
 canvas.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();place(w.target+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?1:10))}};
 box.append(node('p','tiny','파형을 눌러 빨간 시작선을 이동하세요. 민트색은 현재 재생 위치입니다.'));
 const zoom=group(box);
 zoom.classList.add('studioZoom');
 for(const n of [0.25,0.5,1,2,4,8,16])zoom.append(btn(n+'초',()=>{span=n*1000;w.frame=Math.min(lengthMs,span);load();for(const k of zoom.children)k.classList.toggle('on',k.textContent===n+'초')},null,span===n*1000?'on':''));
 const nudge=group(box);
 nudge.classList.add('studioNudge');
 for(const n of [-100,-10,-1,1,10,100])nudge.append(btn(signed(n),()=>{pulse(true);place(w.target+n)}));
 const controls=group(box),play=btn(playing?'정지':'재생',toggle);play.id='wavePlay';
 controls.append(play,btn('미리 듣기',()=>{previewLyric(w.target,1200)},'play'));
 const commit=group(box);commit.append(btn('되돌리기',()=>place(original)),btn('시작점 적용',()=>{
  if(!checkLyricSession(session))return;
  try{
   const changed=editRow(doc,index,sourceTime(w.target),r.text);
   if(setEdit(changed.raw,delta,{session,expected:doc.rows.length})){seekDisplayTime(w.target);openEditor();toast('시작점을 저장했습니다.')}
  }catch(e){toast(e.message)}
 },'check','accent'));
 place(w.target);
}
function wordEditor(index=currentRow(),requested){
 if(!doc.rows[index])return toast('가사 줄을 다시 선택하세요.');
 if(!doc.rows.length)return toast('가사를 먼저 연결하세요.');
 const sourceSession=lyricSession();
 if(doc.sub&&blockIncompleteConversion(sourceSession))return;
 if(doc.sub)return confirmSheet('단어 시간을 찍으려면 앱 편집본을 LRC로 변환합니다. 자막 서식은 편집 이력에서 복원할 수 있습니다. 계속할까요?',()=>{
  editSubtitleRow(index,wordEditor,sourceSession);
 });
 const row=doc.rows[index],parts=wordUnits(row),box=sheet('단어별 시간 찍기','words');
 lineChoice(box,index,wordEditor);
 if(!parts.length){box.append(node('p','','가사가 있는 줄을 선택하세요.'));return}
 const session=lyricSession(),{key,stamps,save}=rowSession('words',index,requested);
 const start=row.start+doc.adjust+delta,limit=wordLimit(doc,index,delta,lengthMs);
 const summary=node('p'),tokens=node('div','tokens');box.append(summary,tokens);
 const draw=()=>{
  tokens.replaceChildren();
  parts.forEach((word,i)=>{
   const b=btn(word.trim(),()=>{if(i<stamps.length)seekDisplayTime(stamps[i])},null,i===stamps.length?'nextWord':i<stamps.length?'doneWord':'');
   if(i<stamps.length)b.append(node('small','',clock(stamps[i],true)));tokens.append(b)
  });
  summary.textContent=clock(start,true)+'  ·  '+stamps.length+' / '+parts.length+'개  ·  '+(parts[stamps.length]?.trim()||'완료');
 };
 const remember=()=>{save({start,limit,stamps});draw()};
 box.append(node('p','', (Number.isFinite(limit)?clock(limit,true)+' 이전에 ':'')+'부르는 순간에 맞춰 시간 찍기를 누르세요. 띄어쓰기가 없는 한 단어는 글자별로 나눕니다.'));
 const listen=group(box);listen.append(btn('처음부터 듣기',()=>{previewLyric(start,1400)}),btn('재생 / 정지',toggle));
 const g=group(box);
 g.append(btn('하나 취소',()=>{pendingStamp=null;if(stamps.length){stamps.pop();remember()}}),btn('시간 찍기',()=>{
  if(stamps.length===parts.length||pendingStamp)return;
  const token=++stampSequence;
  pendingStamp={token,id,accept(ms){
   if(ms>=limit)return toast(clock(limit,true)+' 이전에 찍어 주세요.');
   if(ms<start||stamps.length&&ms<=stamps[stamps.length-1])return toast('줄 범위 안에서 순서대로 찍어 주세요.');
   stamps.push(ms);remember()
  }};send('stamp',{id,token});
 },'clock','accent'));
 action(box,'단어 시간 적용','check',()=>{
  if(!checkLyricSession(session))return;
  try{if(setEdit(tagWords(doc,index,stamps,delta,lengthMs),delta,{session,expected:doc.rows.length,consume:[key]})){openEditor()}}catch(e){toast(e.message)}
 });draw();
}
function lineLoop(index=currentRow(),endIndex=index){
 if(!doc.rows[index]||!doc.rows[endIndex])return toast('가사 줄을 다시 선택하세요.');
 const session=lyricSession();
 if(!doc.rows.length)return toast('가사를 먼저 연결하세요.');
 const box=sheet('가사 구간 반복','lyricLoop');
 const select=label=>{
  const field=node('select');field.setAttribute('aria-label',label);
  doc.rows.forEach((r,i)=>field.append(new Option((i+1)+' · '+clock(r.start+doc.adjust+delta,true)+'  '+lineText(r.text),i)));
  field.value=index;box.append(node('h3','',label),field);return field;
 };
 const first=select('시작 줄'),last=select('마지막 줄'),hint=node('p');
 // Account for the output route before clipping to media bounds.
 last.value=endIndex;
 const range=()=>{
  if(!sameLyrics(session))throw Error('가사가 바뀌었습니다. 구간을 다시 선택하세요.');
  return lyricInterval(doc,+first.value,+last.value,playbackTime(delta),lengthMs)
 };
 const preview=()=>{try{const r=range();hint.textContent=clock(r.a,true)+'  –  '+clock(r.b,true)}catch(e){hint.textContent=e.message}};
 first.onchange=()=>{if(+last.value<+first.value)last.value=first.value;preview()};last.onchange=preview;preview();box.append(hint);
 const g=group(box);
 g.append(btn('반복 해제',()=>{send('loop');closeSheet()}),btn('구간 재생',()=>{
  try{const r=range();closeSheet();chooseView('player');changeMode('lyric');send('loop',r);if(!playing)send('play')}catch(e){toast(e.message)}
 },'repeat','accent'));
 action(box,'이 구간으로 연습 설정','clock',()=>{try{training(range())}catch(e){toast(e.message)}});
}

function revisions(){
 const box=sheet('편집 이력','history');box.append(node('p','','저장된 이력을 불러오고 있습니다…'));send('history',{id});
}
function listRevisions(m){
 if(m.id!==id||sheetType!=='history')return;
 if(m.changed)scheduleBackup();
 const box=sheet('편집 이력','history');
 box.append(node('p','',m.items.length?'자동 이력 12개와 이름 붙인 버전 12개를 따로 보관합니다. 항목을 누르면 내용을 확인할 수 있습니다.':'이 곡에는 아직 저장된 변경 이력이 없습니다.'));
 action(box,'현재 버전에 이름 붙이기','save',nameRevision);
 for(const entry of m.items){
  const b=action(box,'','undo',()=>send('recall',{id,when:entry.when}));
  b.append(desc((entry.name?'★ '+entry.name+' · ':'')+new Date(entry.when).toLocaleString('ko-KR')+' · '+signed(entry.delta),cleanLine(entry.raw)||'빈 가사'));
 }
 action(box,'편집기로 돌아가기','left',openEditor);
}
function previewRevision(m){
 if(m.id!==id||sheetType!=='history')return;
 const box=sheet('저장된 가사 미리보기','history');
 box.append(node('p','',new Date(m.when).toLocaleString('ko-KR')+' · '+signed(m.delta)));
 if(m.name){
  box.append(node('h3','',m.name));
  action(box,'이름 붙인 버전 삭제','trash',()=>confirmSheet('이 버전을 삭제할까요?',()=>{sheet('편집 이력','history');send('versionDelete',{id,when:m.when})}));
 }
 const preview=node('textarea');preview.readOnly=true;preview.value=m.raw;preview.setAttribute('aria-label','이전 가사');box.append(preview);
 action(box,'현재 가사와 비교','list',()=>comparison(m,{raw:doc.raw,delta},()=>{sheet('편집 이력','history');previewRevision(m)}));
 group(box).append(btn('목록',revisions),btn('이 버전 복원',()=>{
  if(setEdit(m.raw,m.delta,{restore:true})){openEditor();toast('이전 가사와 보정값을 복원했습니다.')}
 },'undo','accent'));
}
function checkLyricSize(text){
 if(new Blob([text]).size>2*1024*1024)throw Error('가사가 다시 열 수 있는 크기(2 MiB)를 넘습니다. 구간을 나눠 저장하세요.');
 return text;
}
function formats(){
 const box=sheet('가사 내보내기');
 action(box,'LRC · 단어 시간 포함','save',exportFile);
 action(box,'TTML · 단어 시간과 다국어','save',()=>{
  try{
   const text=checkLyricSize(exportTTML(doc,delta,lengthMs,twoLineReading()));
   const run=()=>{closeSheet();send('save',{id,text,format:'ttml'})};
   if(doc.notes.length)confirmSheet('해석할 수 없는 줄은 제외됩니다. 내보낼까요?',run);else run();
  }catch(e){toast(e.message)}
 });
 for(const [ext,title] of [['srt','SRT · 동영상 자막'],['vtt','WebVTT · 웹 자막']])action(box,title,'save',()=>{
  try{
   const report=exportCheck(doc,delta,lengthMs,ext);
   const loss={},text=checkLyricSize(subtitles(doc,delta,lengthMs,ext,loss,twoLineReading())),warnings=[];
   if(report.details.some(x=>x.kind==='word'||x.kind==='duplicate'))warnings.push('싱크 검사 경고가 있습니다. 자막에는 줄 단위 시간만 저장됩니다.');
   const run=()=>{closeSheet();send('save',{id,text,format:ext})};
   if(doc.notes.length)warnings.push('원문에 시간 경고가 있습니다. 읽지 못한 자막은 제외됩니다.');
   if(loss.omitted)warnings.push('재생 범위 밖의 '+loss.omitted+'줄이 제외됩니다.');
   if(loss.trimmed)warnings.push(loss.trimmed+'줄의 시작 또는 종료 시각이 재생 범위에 맞게 잘립니다.');
   if(warnings.length)confirmSheet(warnings.join('\n')+'\n이대로 내보낼까요?',run);else run();
  }catch(e){toast(e.message)}
 });
 box.append(node('p','','자막은 줄 단위로 저장합니다. 곡의 싱크 보정은 적용하고 출력 기기 보정은 제외합니다. 번역문은 두 번째 줄에 표시합니다.'));
}
// Carry a selection across a reload only if the same text identifies one row in both documents.
function lyricAnchor(i,previous=doc){
 const owner=id;
 return ()=>{
  if(owner!==id||!previous.rows[i])return -1;
  if(previous.raw===doc.raw)return i;
  const matches=r=>r.text===previous.rows[i].text;
  return previous.rows.filter(matches).length===1&&doc.rows.filter(matches).length===1?doc.rows.findIndex(matches):-1
 }
}
function withLyricAnchor(resolve,open){
 const n=resolve();
 if(n>=0)return open(n);
 openEditor();toast('이전 줄을 구분할 수 없습니다. 새 가사에서 다시 선택하세요.')
}
function editTools(i=currentRow()){
 const resolve=lyricAnchor(i),launch=fn=>()=>withLyricAnchor(resolve,fn);
 const box=sheet('싱크 도구');
 action(box,'트랙 타임라인','list',launch(timelinePanel));
 action(box,'이 줄부터 구간 보정','clock',launch(rangePanel));
 action(box,'파형에서 시작점 조절','locate',launch(waveform));
 action(box,'단어별 시간 찍기','clock',launch(wordEditor));
 action(box,'가사 구간 반복','repeat',launch(lineLoop));
 action(box,'듀엣 파트 · 줄 나누기와 합치기','words',launch(structure));
 action(box,'곡별 연습 설정','clock',practice);
 action(box,'가사 찾기 · 바꾸기','search',()=>replacePanel());
 action(box,'편집 전후 비교','list',compareRecent);
 action(box,'편집 이력 · 복원','undo',revisions);
 action(box,'가사 내보내기 · LRC / TTML / SRT / VTT','save',formats);
}
// Only the latest request from the still-open editor may replace that editor.
let pendingInfo=null,infoSerial=0;
const infoSession=Date.now().toString(36);

function trackInfo(t,existing=null){
 const box=sheet('곡 정보와 표지','info',[t.id]),head=node('div','infoCover'),pic=node('i');
 art(pic,t);head.append(pic);
 const area=node('div');head.append(area);box.append(head);
 const fields={};
 for(const [key,title] of [['title','곡 제목'],['artist','아티스트'],['album','앨범']]){
  const field=node('input');field.setAttribute('aria-label',title);field.maxLength=250;field.value=existing?.[key]??(key==='artist'?credited(t):t[key]);
  fields[key]=field;box.append(node('h3','',title),field)
 }
 const values=()=>({id:t.id,title:fields.title.value.trim(),artist:fields.artist.value.trim(),album:fields.album.value.trim()});
 function request(op,args={}){
  if(!validateSheetTargets())return;
  const infoRequest=infoSession+'-'+(++infoSerial);
  pendingInfo={id:t.id,infoRequest,read:values,snapshot:JSON.stringify(values()),art:op!=='trackInfo'};
  send(op,{...args,id:t.id,infoRequest})
 }
 action(area,'표지 선택','folder',()=>request('pickArt'));
 if(t.custom)action(area,'기본 표지로','undo',()=>request('artReset'));
 box.append(node('p','','표지는 선택 즉시 바뀝니다. 변경 사항은 이 앱에만 저장되며 원본 음원은 유지됩니다.'));
 const controls=group(box);
 if(t.edited)controls.append(btn('정보 초기화',()=>request('trackInfo',{reset:true})));
 controls.append(btn('곡 정보 저장',()=>{
  const v=values();if(!v.title||!v.artist||!v.album)return toast('빈칸을 모두 채워 주세요.');
  request('trackInfo',v)
 },'check','accent'));
}
function updateInfo(m){
 scheduleBackup();
 const t=lookup(m.id);if(!t)return;
 const wasAlbum=tab===1&&inside?.key===albumKey(t);
 for(const field of ['title','artist','album','cover','edited','custom'])t[field]=m[field];
 t.credit=m.artist;applyCredit(t);indexTrack(t);
 if(t.id===id){
  $('title').textContent=$('miniName').textContent=t.title;$('artist').textContent=t.artist;
  updateArtwork(t);paint(true);
 }
 if(wasAlbum&&inside.key!==albumKey(t))inside=null;
 renderLibrary(true);
 const req=pendingInfo;
 if(sheetType!=='info'||!req||req.id!==m.id||req.infoRequest!==m.infoRequest)return;
 pendingInfo=null;
 const current=req.read();
 if(req.art)trackInfo(t,current);
 else if(JSON.stringify(current)===req.snapshot)closeSheet();
 else return toast('저장 요청 후 수정한 내용은 아직 저장되지 않았습니다.');
 toast(req.art?'표지를 변경했습니다.':'변경 사항을 저장했습니다.');
}
let immersive=false,listening=false;
function setListening(on,dragged=false){
 if(on===listening||immersive||on&&!song)return;
 closeSheet();abortScrub();stopCascade();endTravel();
 const fromMini=musicLayout()&&on&&view==='library'&&!splitView();
 const before=(fromMini?$('miniArt'):visibleArt()).getBoundingClientRect();
 const split=splitView();
 listening=on;
 document.body.classList.toggle('listening',on);
 view=on?'player':'library';
 if(!on){lastPane=mode;lastKey=id}
 hold=0;
 panes();resetControls();
 send('immersive',{value:on});
 if(!quietMotion()&&!dragged){
  if(fromMini)glidePlayer(true,0,before);
  else if(on||splitView()){
   artFlight(before,visibleArt(),340);
   animateStage($('transport'),[{opacity:.3},{opacity:1}],245);
  }else artFlight(before,$('miniArt'),315);
  if(on&&split)animateStage($('backdrop'),[{clipPath:'inset(0 0 0 34%)'},{clipPath:'inset(0)'}],305);
 }
 requestAnimationFrame(()=>paint(true));
}
function fullLyrics(value=true){
 if(value&&(!song||!doc.rows.length))return toast('가사를 먼저 연결하세요.');
 closeSheet();immersive=value;document.body.classList.toggle('immersive',value);
 chooseView('player');changeMode('lyric');send('immersive',{value:value||listening});
}
function sleepPanel(){
 const box=sheet('취침 타이머');
 box.append(node('h3','','종료 전 페이드아웃'));
 const g=group(box);
 let fade=prefs.sleepFade??30;
 for(const sec of [0,10,30,60]){
  const b=btn(sec?sec+'초':'끔',()=>{
   fade=sec;for(const c of g.children)c.classList.toggle('on',c===b);
  },null,sec===fade?'on':'');g.append(b);
 }
 box.append(node('p','','시간을 선택하면 마지막 구간에서 소리가 서서히 줄어든 뒤 멈춥니다. 기기 음량은 바뀌지 않습니다.'));
 if(sleepAfter)action(box,'곡 종료 후 취침 해제','close',()=>{send('sleepAfter',{enabled:false});closeSheet()});
 if(timerLeft)action(box,'타이머 해제  ·  '+Math.ceil(timerLeft/60000)+'분 남음','close',()=>{send('timer',{value:0});closeSheet()});
 for(const n of [1,10,15,20,30,45,60,90])action(box,n+'분 후 일시 정지','clock',()=>{
  if(!saveSettings({sleepFade:fade}))return;send('timer',{value:n,fade});closeSheet();toast(n+'분 후 일시 정지')
 });
 if(!sleepAfter)action(box,'현재 곡이 끝나면 일시 정지','one',()=>{
  const start=()=>{send('sleepAfter',{enabled:true});closeSheet();toast('현재 곡이 끝나면 멈춥니다.')};
  if(loopA>=0||timerLeft)confirmSheet('현재 구간 반복이나 시간 타이머를 해제하고 곡이 끝나면 멈출까요?',start);else start();
 });
}
function gestures(){
 const box=sheet('재생 제스처');
 action(box,'터치 진동  ·  '+(prefs.haptics===false?'끔':'켬'),prefs.haptics===false?'settings':'check',()=>{
  if(!saveSettings({haptics:prefs.haptics===false}))return;pulse();gestures()
 });
 box.append(node('p','','좋아요, 탐색, 싱크 조정 시 기기의 터치 진동 설정을 따릅니다.'));
 action(box,'표지 제스처  ·  '+(prefs.gestures===false?'끔':'켬'),prefs.gestures===false?'settings':'check',()=>{
  if(!saveSettings({gestures:prefs.gestures===false}))return;gestures()
 });
 box.append(node('p','','미니 플레이어를 위로 밀어 열고 곡 정보를 아래로 밀어 접을 수 있습니다. 진행 막대를 잡고 위로 올릴수록 세밀하게 탐색합니다. 앨범 표지를 왼쪽으로 밀면 다음 곡, 오른쪽으로 밀면 이전 곡을 재생합니다. 위로 밀면 전체 화면 가사, 아래로 밀면 일반 화면에서는 재생 또는 일시 정지하고, 전체 화면 감상 중에는 화면을 접습니다. 한 번 누르면 가사가 열립니다.'));
}
function installGestures(){
 installSheetDrag();installMenuMotion();
 let down=null,skipClickUntil=0;
 const el=$('cover');
 el.addEventListener('pointerdown',e=>{
  if(prefs.gestures===false||!e.isPrimary||e.button!==0)return;
  skipClickUntil=0;
  el.setPointerCapture(e.pointerId);down={x:e.clientX,y:e.clientY,pointer:e.pointerId};
 });
 el.addEventListener('pointercancel',()=>down=null);
 el.addEventListener('pointerup',e=>{
  if(!down||e.pointerId!==down.pointer)return;
  const x=e.clientX-down.x,y=e.clientY-down.y;down=null;
  if(performance.now()<suppressJumpUntil)return;
  if(Math.max(Math.abs(x),Math.abs(y))<52)return;
  skipClickUntil=performance.now()+350;
  if(Math.abs(x)>Math.abs(y))send(x<0?'next':'prev');else if(y<0)fullLyrics();else if(!listening&&(!musicLayout()||splitView()))toggle();
 });
 el.addEventListener('click',e=>{if(performance.now()<skipClickUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
}
function attachStudio(){
 installGestures();
 const bar=node('div','stageBar');bar.append(btn('전체 화면 닫기',()=>fullLyrics(false),'down'),btn('재생 / 정지',toggle,'play'));
 $('player').append(bar);
}
function studioEvent(type,m){
 switch(type){
  case 'wave':
   if(sheetType==='wave'&&waveView?.request===m.request&&m.id===id)waveView.show(m.values);return true;
  case 'noWave':
   if(sheetType==='wave'&&waveView?.request===m)waveView.show(null);return true;
  case 'history':listRevisions(m);return true;
  case 'revision':previewRevision(m);return true;
  case 'infoChanged':updateInfo(m);return true;
 }
 return false;
}

let soundSettings={eq:false,level:false,fade:0,bands:[0,0,0,0,0]};
const themes=[['coral','코랄'],['ocean','바다'],['lilac','라일락'],['mono','미드나잇']];
function soundPanel(){
 const y=sheetType==='sound'?$('content').scrollTop:0,box=sheet('사운드 설정','sound'),s={...soundSettings,bands:soundSettings.bands.slice()};
 const update=(redraw=true)=>{
  if(!store('audioPrefs',s)){soundPanel();return}
  soundSettings={...s,bands:s.bands.slice()};send('sound',s);if(redraw)soundPanel();
 };
 action(box,'음량 평준화  ·  '+(s.level?'켬':'끔'),s.level?'check':'settings',()=>{s.level=!s.level;update()});
 box.append(node('p','','곡의 일부를 분석해 큰 소리를 낮춥니다. 처음 분석하는 동안에는 원래 음량으로 재생됩니다.'));
 box.append(node('h3','','크로스페이드  ·  기본 속도에서 적용'));
 const auto=btn('자동 · 곡 길이에 맞춤',()=>{s.fade=-1;update()},'wave',s.fade===-1?'autoMix on':'autoMix');
 auto.id='autoMix';auto.setAttribute('aria-pressed',s.fade===-1);box.append(auto);
 box.append(node('p','','자동은 짧은 쪽 곡 길이의 4%만큼 1~7초 동안 겹칩니다. 같은 앨범이나 20초 미만 곡은 겹치지 않습니다. 아래에서 끄거나 직접 초를 고르세요.'));
 const fade=group(box);
 for(const sec of [0,2,4,6,8,10])fade.append(btn(sec?sec+'초':'끔',()=>{s.fade=sec;update()},null,sec===s.fade?'on':''));
 action(box,'이퀄라이저  ·  '+(s.eq?'켬':'끔'),s.eq?'check':'settings',()=>{s.eq=!s.eq;update()});
 const presets=group(box);
 for(const [label,bands] of [['기본',[0,0,0,0,0]],['저음',[5,3,0,-1,0]],['보컬',[-2,0,3,3,1]],['선명하게',[0,-1,1,3,4]]]){
  presets.append(btn(label,()=>{s.bands=bands;s.eq=true;update()},null,s.eq&&String(s.bands)===String(bands)?'on':''));
 }
 ['60 Hz','230 Hz','910 Hz','3.6 kHz','14 kHz'].forEach((hz,i)=>{
  const row=node('label','band'),slider=node('input'),val=node('b','',s.bands[i]+' dB');
  slider.type='range';slider.min=-10;slider.max=10;slider.value=s.bands[i];slider.disabled=!s.eq;
  slider.oninput=()=>{val.textContent=slider.value+' dB'};
  slider.onchange=()=>{s.bands[i]=Number(slider.value);update(false)};
  row.append(node('span','',hz),slider,val);box.append(row);
 });
 box.append(node('p','','기기의 지원 대역에 맞춰 적용합니다. 구간 반복, 한 곡 반복, 배속 재생 중에는 곡을 겹치지 않습니다.'));
 box.scrollTop=y;
}
function themePanel(){
 const box=sheet('화면과 가사','theme');
 action(box,'테마와 모션 · 시스템 / 밝기 / 대비','settings',displayPanel);
 action(box,'가사 재생 중 조작부 자동 숨김 · '+(prefs.hideTransport===false?'끔':'켬'),prefs.hideTransport===false?'settings':'check',()=>{
  prefs.hideTransport=prefs.hideTransport===false;applyPrefs();themePanel();
 });
 if(song)action(box,'이 곡의 가사 모양','words',styleForSong);
 box.append(node('h3','','컬러 테마'));
 const g=group(box);
 for(const [key,title] of themes){
  const b=btn(title,()=>{prefs.theme=key;applyPrefs();themePanel()},null,key===(prefs.theme||'coral')?'on':'');
  b.prepend(node('i','swatch '+key));g.append(b);
 }
 box.append(node('h3','','앨범 배경 움직임'));
 const motion=group(box);motion.id='backgroundMotion';
 for(const [value,name] of [['auto','기본'],['eco','절약'],['off','끄기']]){
  const on=value===(prefs.backgroundMotion||'auto');
  const b=btn(name,()=>{prefs.backgroundMotion=value;applyPrefs();themePanel()},null,on?'on':'');
  b.setAttribute('aria-pressed',on);motion.append(b)
 }
 action(box,'움직임과 터치','settings',motionPanel);
 box.append(node('p','',backdrop.limited?'기기 설정에 따라 배경이 멈춰 있습니다.':'절약 모드는 재생 중에만 배경을 천천히 움직입니다. 끄기를 선택해도 표지 색은 유지됩니다.'));
 action(box,'원문 · 발음 · 번역 표시','words',layerPanel);
 action(box,'가사 원근 효과 · '+(prefs.lyricDepth===false?'끔':'켬'),prefs.lyricDepth===false?'settings':'check',()=>{
  prefs.lyricDepth=prefs.lyricDepth===false;applyPrefs();paint(true);themePanel();
 });
 action(box,'간주 카운트다운 · '+(prefs.cues===false?'끔':'켬'),prefs.cues===false?'settings':'check',()=>{
  prefs.cues=prefs.cues===false;applyPrefs();paint(true);themePanel();
 });
 action(box,'태블릿 분할 화면  ·  '+(prefs.split===false?'끔':'켬'),prefs.split===false?'settings':'check',()=>{
  wideLibrary=false;prefs.split=prefs.split===false;applyPrefs();renderLibrary(true);themePanel();
 });
 box.append(node('p','','가로 960, 세로 630 이상인 넓은 화면에서 보관함과 플레이어를 나란히 표시합니다. 가로로 넓은 플레이어에서는 표지와 가사를 함께 보여 줍니다.'));
}
function splitView(){return !wideLibrary&&!listening&&!immersive&&prefs.split!==false&&matchMedia('(min-width:960px) and (min-height:630px)').matches}
function panes(){
 syncTabs();
 const split=splitView(),hideShelf=!split&&view!=='library';
 if(hideShelf&&!$('library').hidden){
  if(tab===5)storedRails=railPositions();
  if(awayScroll==null)awayScroll=$('shelf').scrollTop
 }
 libraryLayout(split);document.body.classList.toggle('split',split);
 $('library').hidden=hideShelf;if(hideShelf)closeSide();
 if(!hideShelf&&awayScroll!=null){const top=awayScroll;awayScroll=null;resumeShelf(top);if(tab===5)restoreRails(storedRails);flushShelfUpdates()}
$('player').hidden=!split&&view!=='player';
 updateSystemBars();
 backdrop.display(!$('player').hidden,prefs.backgroundMotion,listening);
 layoutPlayer();
}
function lineText(text){
 const lead=visibleLayers({text})[0].value;
 return (doc.sub?lead:plain(lead)).trim();
}
function cleanLine(s){
 // Strip only actual cue prefixes. Titles like [Intro] are lyric text.
 return plain(s.replace(/^[ \t]*\[(?:ar|ti|al|by|offset|length|lang|re|ve):[^\]\n]*\][ \t]*$/gim,'').replace(/^(?:[ \t]*\[[\d:., \t]+\])+/gm,prefix=>
  prefix.replace(/\[([^\]]+)\]/g,(tag,t)=>Number.isFinite(parseTime(t))?'':tag)
 ).replace(/\|\|/g,' · ')).trim();
}
const lyricQuery=s=>s.normalize('NFC').toLowerCase();
function lyricFinder(){
 const box=sheet('가사 검색','lyrics-search');
 const input=node('input'),matches=node('div');
 input.type='search';input.maxLength=120;input.placeholder='찾고 싶은 가사나 번역문';input.setAttribute('aria-label','가사 검색');
 const query=()=>lyricQuery(input.value.trim());
 const searchAll=()=>{if(query())send('lyricSearch',{query:query()})};
 input.onkeydown=e=>{if(e.key==='Enter')searchAll()};
 input.oninput=()=>{
  matches.replaceChildren();const q=query();if(!q)return;
  const found=doc.rows.filter(r=>lyricQuery(rowText(r)).includes(q));
  matches.append(node('h3','','현재 곡 · '+found.length+'줄'));
  pageActions(matches,found,r=>action(matches,short(Math.max(0,r.start+doc.adjust+delta))+'   '+rowText(r).replace(/\|\|/g,' · '),'locate',()=>{
   closeSheet();chooseView('player');changeMode('lyric');seekLyric(r);
  }));
 };
 box.append(input);action(box,'보관함 전체에서 찾기','search',searchAll);box.append(matches);input.focus();
}
function lyricResults(msg){
 if(sheetType!=='lyrics-search')return;
 const input=$('content').querySelector('input');if(!input||lyricQuery(input.value.trim())!==msg.query)return;
 const hit=new Map(msg.hits.map(h=>[h.key,h.excerpt]));
 for(const k of recordKeys())if(k.startsWith('edit.')){
  const source=pref(k,null)?.raw||'',key=k.slice(5);
  const d=parseLyrics(source);
  const raw=(d.rows.length?d.rows.map(rowText).join('\n'):plain(source)).normalize('NFC');
  const i=raw.toLowerCase().indexOf(msg.query);
  if(i===-1)hit.delete(key);else hit.set(key,raw.slice(Math.max(0,i-18),i+msg.query.length+28));
 }
 const results=tracks.filter(t=>recordingVisible(t)&&hit.has(t.id)),box=sheet('가사 검색 · '+results.length+'곡');
 action(box,'다시 검색','search',lyricFinder);
 box.append(node('p','','「'+msg.query+'」'+(msg.failed?'  ·  읽기 실패 '+msg.failed+'곡':'')));
 pageActions(box,results,t=>{
  const b=action(box,'','words',()=>{
   if(t.missing)return reconnect(t);
   chooseOccurrence(t,msg.query,results);

  });
  b.append(desc(t.title,hit.get(t.id).replace(/\[\d+:[\d:.,]+\]/g,'').replace(/\|\|/g,' · ').trim()));
 });
}
let pendingLyric=null;

// Match Android document and MediaStore labels without treating an unknown folder as a basename.
// Strip storage labels only at the boundary. Canonical keys are never parsed twice.
const listKey=value=>value.normalize('NFC').toLowerCase();
function listPath(value,literal=false){
 let path=value.trim().normalize('NFC').replace(/\\/g,'/');
 const primary=/^(?:\/storage\/emulated\/0|\/sdcard|내장 저장소|external_primary)(?:\/+|$)|^primary:\/*/i;
 const internal=!literal&&primary.test(path);
 // Fully qualified removable paths stay in their own namespace. Older exports
 // used UUID/folder. An actual internal UUID-named folder is escaped with ./.
 const card=!literal&&!internal&&path.match(/^(?:\/storage\/)?([a-f\d]{4}-[a-f\d]{4})(?::\/*|\/+|$)/i);
 if(card)path=path.slice(card[0].length);
 else if(internal)path=path.replace(primary,'');
 const absolute=path.startsWith('/'),parts=[];
 for(const part of path.split('/')){
  if(!part||part==='.')continue;
  if(part==='..'){
   if(!parts.length)return null;
   parts.pop()
  }else parts.push(part)
 }
 return {path:(card?'/storage/'+card[1].toLowerCase()+(parts.length?'/':''):absolute?'/':'')+parts.join('/'),internal,card:!!card}
}
function playlistLocation(row,root=false){
 let path=row.trim().replace(/\\/g,'/');
 if(/^file:/i.test(path)){
  if(!/^file:(?:\/\/(?:localhost)?)?\/(?!\/)/i.test(path))return null;
  try{
   path=path.replace(/^file:(?:\/\/(?:localhost)?)?/i,'').split(/[?#]/,1)[0];
   if(/%(?:2f|5c|00)/i.test(path))return null;
   path=decodeURIComponent(path)
  }catch{return null}
 }
 const info=listPath(path);
 if(!info||!info.path)return null;
 const key=listKey(info.path);
 // Pre-4.3.9 relative exports used the same spelling for a card and an internal directory.
 const legacy=info.card&&/^[a-f0-9]{4}-[a-f0-9]{4}\//i.test(path)?listKey(listPath(path,true).path):null;
 return {key,legacy,qualified:root||info.internal||key.includes('/')||path.startsWith('/')||/(?:^|\/)\.\.\//.test(path)}
}
function trackLocation(t){
 const name=(t.file||t.title).trim(),folder=listPath(t.folder||'');
 if(folder?.card)return {file:folder.path+'/'+name,root:false,qualified:true};
 if(folder?.internal&&!folder.path)return {file:name,root:true,qualified:true};
 if(!folder?.path||/^(?:\/|[a-z]+:)|[\r\n]/i.test(folder.path))return {file:name,root:false,qualified:false};
 return {file:folder.path+'/'+name,root:false,qualified:true}
}
function listFile(t){return trackLocation(t).file}
function exportList(list,confirmed=null,refresh=false){
 if(list.queueExport)list={...list,ids:queue};
 if(list.trackedExport&&!lists.includes(list.original)){closeSheet();return toast('삭제된 목록입니다.')}
 if(list.trackedExport)list=list.original;
 const clean=s=>s.replace(/[\r\n]/g,' ').trim();
 const lines=['#EXTM3U','#PLAYLIST:'+clean(list.name)];
 const skipped=[],known=[];
 for(const [i,key] of list.ids.entries()){
  if(!lookup(key)||deletedRegistrations.has(key))skipped.push(i+1);
  else known.push(key)
 }
 const playable=listItems({ids:known});
 // Keep alternate lyric registrations in a comment, never as duplicate
 // playback rows. Hidden registrations must not leak into a shared file.
 const visible=known.filter(k=>visibleEntry(lookup(k)));
 if(visible.length>playable.length)lines.push('#SYNCNOTE-ORDER:'+visible.join(','));
 const emitted=new Set();
 let ambiguous=false;
 for(const t of playable){
  const location=trackLocation(t),file=clean(location.file),token=listKey(file);
  if(emitted.has(token))ambiguous=true;
  emitted.add(token);
  lines.push('#EXTINF:'+Math.round(t.duration/1000)+','+clean(titleOf(t)),'#SYNCNOTE-ID:'+t.id);
  // Other players can still use the relative path. This marker disambiguates a
  // root file from a bare legacy basename when registration IDs change.
  if(location.root)lines.push('#SYNCNOTE-ROOT');
  const literal=file.startsWith('#')||listPath(file)?.path!==file||/^file:/i.test(file);
  lines.push(literal?'./'+file:file);
 }
 if(!playable.length){if(refresh)closeSheet();return toast(skipped.length?'연결이 끊긴 '+skipped.length+'곡을 먼저 다시 연결해 주세요.':'내보낼 곡이 없습니다.')}
 const text=lines.join('\r\n')+'\r\n';
 if(new Blob([text]).size>4194304)return toast('목록이 4MB를 넘습니다.');
 const fingerprint=JSON.stringify([list.name,skipped,text]);
 if((ambiguous||skipped.length||refresh||confirmed!==null)&&confirmed!==fingerprint){
  const target=lists.includes(list)?{trackedExport:true,original:list}:list;
  const positions=skipped.slice(0,10).join(', ')+(skipped.length>10?' 외 '+(skipped.length-10)+'곡':'');
  const omitted=skipped.length?'연결이 끊긴 목록 순번 '+positions+'번을 제외합니다. ':'';
  confirmSheet((confirmed!==null||refresh?'목록을 다시 확인해 주세요. ':'')+omitted+(ambiguous?'같은 경로의 곡이 있어 다른 플레이어에서는 구분하지 못할 수 있습니다. ':'')+playable.length+'곡을 내보낼까요?',
   ()=>exportList(target,fingerprint),'listExport');
  $('content').refreshExport=()=>exportList(target,null,true);
  return
 }
 closeSheet();send('writeList',{name:list.name,text})
}
function parsePlaylist(msg,preferId=null,choices=new Map()){
 const names=new Map(),paths=new Map();
 const norm=s=>listKey(s.trim());
 const add=(map,k,t)=>{
  const primary=lookup(t.sameAs)||t;
  if(!map.has(k))map.set(k,new Set());
  map.get(k).add(primary.id)
 };
 for(const t of tracks){
  if(deletedRegistrations.has(t.id))continue;
  add(names,norm(t.file||t.title),t);
  const loc=trackLocation(t);
  if(loc.qualified)add(paths,norm(loc.file),t);
 }
 let root=false,rowIndex=0,ambiguous=null,skipped=0;
 let name=msg.name.replace(/\.m3u8?$/i,''),hint='',missed=0,order=null;
 const keys=new Set(),conflicts=[];
 const registered=k=>!deletedRegistrations.has(k)&&lookup(k);
 for(const line of msg.text.replace(/^\uFEFF/,'').split(/\r\n?|\n/)){
  const s=line.trim();if(!s)continue;
  // Older SyncNote exports could put a bare #filename right after the ID.
  if(hint&&s.startsWith('#')){
   const prior=registered(hint);
   if(prior&&norm(prior.file||prior.title)===norm(s)){keys.add(hint);hint='';continue}
   if(s.startsWith('#EXTINF:')||s.startsWith('#SYNCNOTE-ID:')){missed++;hint=''}
  }
  if(s.startsWith('#PLAYLIST:'))name=s.slice(10).trim();
  if(s.startsWith('#SYNCNOTE-ORDER:'))order=s.slice(16).split(',');
  if(s.startsWith('#EXTINF:')||s.startsWith('#SYNCNOTE-ID:'))root=false;
  if(s.startsWith('#SYNCNOTE-ID:'))hint=s.slice(13).trim();
  if(s==='#SYNCNOTE-ROOT'){root=true;continue}
  if(s.startsWith('#'))continue;
  const location=playlistLocation(s,root),path=location?.key,qualified=location?.qualified;
  root=false;rowIndex++;
  const stated=registered(hint);
  let matches=location&&(qualified?paths:names).get(path);
  if(location?.legacy)matches=new Set([...(paths.get(location.legacy)||[]),...(matches||[])]);
  const byPath=matches?.size===1?registered(matches.values().next().value):null;
  let t=stated||byPath;
  // A stale ID with only a bare basename may be a legacy card-root export.
  // A single similarly named file still needs an explicit choice.
  if(matches?.size>1||matches?.size===1&&!stated&&(location.legacy||hint&&!qualified)){
   if(choices.has(rowIndex)){
    const selected=choices.get(rowIndex);
    if(selected===''){skipped++;hint='';continue}
    t=matches.has(selected)||selected===stated?.id?registered(selected):null
   }else if(stated&&matches.has(recordingId(stated.id))&&!qualified){
    t=stated
   }else if(stated&&preferId===true)t=stated;
   else{
    if(!ambiguous)ambiguous={rowIndex,file:s,hintId:stated?.id||'',legacy:!!location?.legacy,candidates:[...matches]};
    t=null
   }
  }else if(stated&&(byPath?!sameRecording(stated.id,byPath.id):!location||qualified||norm(stated.file||stated.title)!==path)){
   conflicts.push({file:s,pathId:byPath?.id||'',hintId:stated.id});
   t=preferId||(!byPath&&preferId===null)?stated:byPath
  }
  if(t&&!registered(t.id))t=null;
  hint='';
  if(t)keys.add(t.id);else missed++;
 }
 if(hint)missed++;
 let ids=[...keys];
 // Recover only aliases belonging to resolved rows. An unrelated missing
 // file must not invalidate the rest of the order comment.
 let skippedVersions=0;
 if(order){
  const resolved=new Map(ids.map(k=>[recordingId(k),k])),groups=new Map();
  for(const k of new Set(order)){
   if(!idFormat.test(k)||!registered(k)){skippedVersions++;continue}
   const ref=recordingId(k);
   if(!resolved.has(ref))continue;
   if(!groups.has(ref))groups.set(ref,[]);
   groups.get(ref).push(k)
  }
  const keep=new Set(ids);
  for(const [ref,group] of groups){
   if(playbackKeys(group)[0]===resolved.get(ref))for(const k of group)keep.add(k)
  }
  const filtered=[...new Set(order.filter(k=>keep.has(k)))];
  const restored=playbackKeys(filtered);
  if(restored.length===ids.length&&restored.every((k,i)=>k===ids[i]))ids=filtered;
  else if(ids.length===resolved.size){
   // Respect external row reordering or replacement.
   ids=ids.flatMap(k=>{
    const group=groups.get(recordingId(k));
    return group&&group.includes(k)&&keep.has(group[0])?group.filter(x=>keep.has(x)):[k]
   })
  }
 }
 return {name:(name||'가져온 목록').slice(0,55),ids,missed,skipped,conflicts,skippedVersions,ambiguous};
}
function importList(msg,choice=null,choices=new Map()){
 const list=parsePlaylist(msg,choice==='id',choices);
 // Invalidate both dialogs if a candidate disappears or changes identity.
 const signature=parsed=>JSON.stringify([parsed,[...new Set([...parsed.ids,...(parsed.ambiguous?.candidates||[]),parsed.ambiguous?.hintId,...parsed.conflicts.flatMap(x=>[x.hintId,x.pathId])])].filter(Boolean).map(k=>{
  const t=lookup(k);return t?[k,titleOf(t),t.album,t.duration,t.folder,t.file,trackLocation(t),recordingId(k),visibleEntry(t)]:null
 })]);
 const expected=signature(list);
 const valid=()=>expected===signature(parsePlaylist(msg,choice==='id',choices));
 const invalidate=()=>{
  closeSheet();toast('보관함이 바뀌었습니다. 재생목록을 다시 가져와 곡을 확인하세요.')
 };
 const watch=()=>{if(!valid())invalidate()};
 if(list.ambiguous){
  const row=list.ambiguous,box=sheet(row.candidates.length===1?'같은 이름의 곡 확인':'같은 경로의 곡 선택','listConflict');
  $('content').refreshImport=watch;
  box.append(node('p','',row.rowIndex+'번째 항목 · '+row.file+' · 후보 '+row.candidates.length+'곡'));
  const select=k=>{
   if(!valid())return invalidate();
   importList(msg,choice,new Map(choices).set(row.rowIndex,k))
  };
  if(row.legacy)box.append(node('p','','이전 형식에서는 내장 폴더와 SD 카드가 같은 경로로 표시됩니다. 저장소를 확인해 주세요.'));
  else if(row.candidates.length===1)box.append(node('p','','기존 등록을 찾지 못했습니다. 파일 이름만 같은 곡일 수 있으니 확인하세요.'));
  const describe=t=>[titleOf(t),t.album||'앨범 미상',t.folder||'폴더 미상',t.file,clock(t.duration||0)].filter(Boolean).join(' · ');
  if(row.hintId){
   box.append(node('p','','기존 곡 · '+describe(lookup(row.hintId))));
   action(box,'기존 곡 정보 사용','list',()=>select(row.hintId))
  }
  const labels=new Map(row.candidates.map(k=>[k,describe(lookup(k))])),counts=new Map();
  for(const label of labels.values())counts.set(label,(counts.get(label)||0)+1);
  pageActions(box,row.candidates,k=>{
   const label=labels.get(k);
   const b=action(box,label+(counts.get(label)>1?' · 등록 '+(row.candidates.indexOf(k)+1):''),'folder',()=>select(k));
   b.style.whiteSpace='normal';b.style.overflowWrap='anywhere';b.style.height='auto'
  });
  action(box,'이 곡 건너뛰기','next',()=>select(''));
  action(box,'취소','left',closeSheet);return
 }
 if(list.conflicts.length&&!choice){
  const box=sheet('재생목록 곡 확인','listConflict');
  box.append(node('p','',list.conflicts.length+'개 경로가 저장된 곡과 다릅니다. 충돌한 항목에 사용할 기준을 선택하세요.'));
  if(list.conflicts.some(row=>!row.pathId))box.append(node('p','','파일 경로를 선택하면 찾지 못한 곡은 건너뜁니다.'));
  for(const row of list.conflicts.slice(0,5))box.append(node('p','',row.file+' · '+(row.pathId?titleOf(lookup(row.pathId)):'연결할 곡 없음')+' / 기존 '+titleOf(lookup(row.hintId))));
  $('content').refreshImport=watch;
  action(box,'파일 경로 사용','folder',()=>valid()?importList(msg,'path',choices):invalidate());
  action(box,'기존 곡 정보 사용','list',()=>valid()?importList(msg,'id',choices):invalidate());
  action(box,'취소','left',closeSheet);return
 }
 if(!list.ids.length){
  if(sheetType==='listConflict')closeSheet();
  if(list.skipped)return toast('직접 건너뛴 곡 '+list.skipped+'곡'+(list.missed?' · 연결할 수 없는 곡 '+list.missed+'곡':'')+' · 재생목록을 저장하지 않았습니다.');
  return toast('일치하는 곡이 없습니다. 먼저 음악 폴더를 추가하세요.')
 }
 const count=new Set(list.ids.map(recordingId)).size;
 const shown=listItems(list).length;
 const visibility=shown<count?' 표시 '+shown+'곡 · 전체 '+count+'곡. 제외한 곡은 보관함 정리에서 복원할 수 있습니다.':'';
 const notice=visibility+(list.skipped?' 직접 건너뛴 곡 '+list.skipped+'곡.':'')+(list.missed?' 연결할 수 없는 '+list.missed+'곡은 건너뜁니다.':'')+
  (list.ids.length>count?' 추가 가사 등록 '+(list.ids.length-count)+'개도 함께 보관합니다.':'')+
  (list.skippedVersions?' 원래 순서에서 확인되지 않은 등록 '+list.skippedVersions+'개가 있습니다.':'');
 const preview=list.ids.slice(0,3).map(k=>titleOf(lookup(k))).join(' / ')+(list.ids.length>3?' …':'');
 confirmSheet('「'+list.name+'」에 '+count+'곡을 담을까요? '+preview+notice,()=>{
  if(!valid())return invalidate();
  const ids=liveMembers(list.ids);
  if(!ids.length)return toast('가져올 곡이 모두 삭제되었습니다.');
  const next={name:list.name,ids};
  if(store('lists',[...lists,next])){lists.push(next);goTab(3);toast(visibility?'목록을 저장했습니다.'+visibility:'재생목록을 가져왔습니다.')}
 },'listConfirm');
 $('content').refreshImport=watch;
}
function playlistTools(){
 const box=sheet('재생목록 가져오기 · 내보내기');
 action(box,'M3U · M3U8 가져오기','folder',()=>{closeSheet();send('readList')});
 box.append(node('p','','보관함의 곡과 연결해 새 목록을 만듭니다. 같은 음원은 한 번만 재생되며, 내보내기에는 화면에 표시된 곡만 담습니다.'));
 box.append(node('h3','','M3U8 내보내기'));
 if(queue.length)action(box,'현재 대기열','save',()=>exportList({name:'재생 대기열',ids:queue,queueExport:true}));
 for(const list of lists)action(box,list.name,'save',()=>exportList(list));
}
function category(field,label){
 const grouped=new Map();
 for(const t of collection){
  const key=t[field]||(isDemo(t)?'데모 음악':'개별 파일');
  if(!grouped.has(key))grouped.set(key,[]);
  grouped.get(key).push(t.id);
 }
 const box=sheet(label+' · '+grouped.size);
 const filter=node('input'),rows=node('div');filter.type='search';filter.placeholder=label+' 검색';
 box.append(filter,rows);
 const all=[...grouped.keys()].sort(collator.compare);
 filter.oninput=()=>{
  rows.replaceChildren();
  pageActions(rows,all.filter(k=>k.toLowerCase().includes(filter.value.trim().toLowerCase())),k=>{
   action(rows,k+'  ·  '+grouped.get(k).length+'곡',field==='artist'?'note':'folder',()=>field==='artist'?openDetail(lookup(grouped.get(k)[0]),'artist'):browse(k,grouped.get(k)));
  });
 };filter.oninput();
}
function browse(name,keys){
 closeSheet();chooseView('library');tab=4;inside={name,ids:keys};$('query').value='';renderLibrary();
}
function smartGroups(items,stats){
 const metric=(type,t)=>Number(stats[type+'.'+t.id])||0;
 const sorted=type=>items.filter(t=>metric(type,t)>0).sort((a,b)=>metric(type,b)-metric(type,a));
 return [['최근 들은 곡',sorted('last')],['자주 듣는 곡',sorted('count')],['오래 들은 곡',sorted('ms')],
 ['아직 듣지 않은 곡',items.filter(t=>!metric('count',t))],['가사 없는 곡',items.filter(t=>!lyricVersion(t))],
 ['최근 추가한 곡',items.slice(-50).reverse()]];
}
let rawListening={},latestStats={},statsReady=false,statsRevision=null;
function visibleStatistics(){
 if(inside?.curated==='replay'||inside?.feed==='replay')return 'replayLog';
 if(listBrowser()&&listOrder==='recent'||(tab===4||tab===5)&&(!inside||inside.hub||inside.discovery||inside.feed||inside.curated))return 'statistics';
 return ''
}
function refreshListening(refreshDay=true){
 if(refreshDay&&['daily','recentPlays'].includes(sheetType))send('dayLog');
 const op=visibleStatistics();
 if(op)send(op);
 if(op!=='statistics'&&['charts','artistInfo'].includes(sheetType))send('statistics')
}
function explore(root){
 const box=node('div','discovery');root.append(box);$('heading').textContent='탐색';
 const metric=k=>collection.reduce((total,t)=>total+(latestStats[k+'.'+t.id]||0),0);
 const elapsed=metric('ms'),minutes=Math.floor(elapsed/60000),summary=node('div','statCard');
 summary.append(node('small','','이 보관함의 누적 감상'),node('b','',(minutes>=60?Math.floor(minutes/60)+'시간 ':'')+(minutes?minutes%60+'분':Math.floor(elapsed/1000)+'초')+'  ·  '+metric('count')+'회'));
 shelfCards(box,collection);box.append(summary);
 const shortcuts=group(box);
 shortcuts.append(btn('아티스트',()=>category('artist','아티스트'),'note'),btn('폴더',()=>category('folder','폴더'),'folder'),btn('가사',lyricFinder,'words'));
 group(box).append(btn('별점 · 태그 필터',()=>rulePanel(),'sort'),btn('북마크 검색',findMarks,'locate'));
 group(box).append(btn('보관함 정리',organizer,'folder'),btn('상세 검색',()=>advancedPanel(),'search'));
 action(box,'태그 관리','pen',manageTags);
 box.append(node('h3','','스마트 재생목록'));
 smartRows(box);
 const groups=smartGroups(collection,latestStats);
 for(const [name,items] of groups){
  const b=action(box,name,'list',()=>browse(name,ids(items)));b.disabled=!items.length;
  b.append(node('small','',items.length+'곡'));
 }
 const top=groups[1][1].slice(0,10);
 if(top.length)box.append(node('h3','','가장 많이 들은 곡'));
 top.forEach((t,i)=>{
  const b=action(box,(i+1)+'  '+t.title,'play',()=>startTrack(t,top));
  b.append(node('small','',latestStats['count.'+t.id]+'회 · '+short(latestStats['ms.'+t.id]||0)));
 });
}

const idFormat=/^(?:[a-f0-9]{32}|d[0-5])$/;
const dataKey=/^(?:prefs|demo|likes|lists|marks|routes|audioPrefs|rules|labels|lyricStyles|trims|libraryView|shelfOrder\.(?:songs|albums)|(?:edit|draft|tap|practice|sets|review)\.(?:[a-f0-9]{32}|d[0-5])|(?:line|words|tap|draft)\.(?:[a-f0-9]{32}|d[0-5])\.\d+)$/;
hydrateRecords();
let batch=[],dates=[],backupTimer=0,backupReady=false,dirty=replayedRecords,rollback=null,pendingRestore=null;
let route='',routeLabel='',routes=pref('routes',{});
let routePreview=null;
function compensation(){return Math.round((routePreview?.device===route?routePreview.val:routes[route]||0)*speed)}
function endPreview(){if(routePreview){routePreview=null;paint(true)}}
function scheduleBackup(){
 dirty=true;if(!backupReady||rollback||pendingRestore)return;
 clearTimeout(backupTimer);backupTimer=setTimeout(()=>makeBackup(),4000);
}
function withoutOrphanPins(settings,playlists){
 const keys=settings?.pinSequence;
 if(!Array.isArray(keys))return settings;
 const ids=new Set((playlists||[]).filter(l=>l.pinKey).map(l=>'list:'+l.pinKey));
 const keep=keys.filter(k=>!k.startsWith('list:')||ids.has(k));
 return keep.length===keys.length?settings:{...settings,pinSequence:keep}
}
function values(includeDrafts=true){
 const snapshot={};
 for(const k of recordKeys())if(dataKey.test(k))snapshot[k]=JSON.parse(recordValue(k));
 // Use the same latest draft as readDraft, including storage quota failures.
 if(includeDrafts)for(const [k,v] of transientDrafts)if(dataKey.test(k))snapshot[k]=v;
 if(snapshot.prefs)snapshot.prefs=withoutOrphanPins(snapshot.prefs,snapshot.lists);
 // Only a proven source/version pair is portable across database generations.
 for(const [k,d] of Object.entries(snapshot))if(k.startsWith('tap.')&&d?.source){
  snapshot[k]={...d,bound:d.version!=null&&d.version===sourceVersion(d.source)&&snapshot[d.source]===d.raw}
 }
 return normalizeEdits(snapshot);
}
function checkSnapshot(snapshot,merged=false){
 const data=snapshot.prefs?snapshot:{...snapshot,prefs:{...prefs}};
 if(!validBackup(data))throw Error('저장된 항목의 형식을 확인하세요. 기존 백업은 유지됩니다.');
 if(new Blob([JSON.stringify(data)]).size>20*1024*1024)
  throw Error(merged?'복구 후 데이터가 백업 한도(20 MiB)를 넘습니다. 항목을 다시 선택하거나 현재 초안과 목록 표지를 정리해 주세요.':'현재 데이터가 백업 한도(20 MiB)를 넘었습니다. 필요한 초안을 별도로 보관한 후 초안이나 목록 표지를 줄여 주세요.');
 return data
}
function submitBackup(snapshot,options){
 const message=JSON.stringify({op:'backup',values:checkSnapshot(snapshot),revision:generation,...options});
 window.Android.post(message);
}
function makeBackup(download=false,notify=false,replaceFull=false){
 if(rollback||pendingRestore||readingBackup||sheetType==='restore'||sheetType==='restoreConfirm')return;
 if(download){
  // Export is a read-only snapshot. Leave the automatic timer and revision alone.
  try{submitBackup(values(),{export:true})}
  catch(e){toast(e.message||'ZIP을 준비하지 못했습니다.')}
  return
 }
 if(backupJob||sheetType==='backupReplace')return;
 const protectedCopies=dates.slice(2).some(Boolean);
 if(!replaceFull&&(retryFull||notify&&!retrySlot&&protectedCopies)){
  if(notify){
   const expected=JSON.stringify(dates);
   clearTimeout(backupTimer);
   confirmSheet('보호 중인 복구용 사본을 모두 지우고 일반 백업으로 교체할까요?',()=>{
    if(expected!==JSON.stringify(dates)){backups();return toast('사본이 변경되었습니다. 다시 확인하세요.')}
    makeBackup(false,true,true)
   },'backupReplace')
  }
  return
 }
 clearTimeout(backupTimer);
 backupJob=Date.now()+'-'+(++backupSequence);
 try{
  submitBackup(values(),{job:backupJob,notify,deferred:(retrySlot||protectedCopies)&&!replaceFull,
   replaceFull,expectedDates:replaceFull?dates:undefined});
  dirty=false
 }catch(e){backupJob=null;dirty=true;toast(e.message||'백업을 완료하지 못했습니다. 초안과 저장 공간을 확인하세요.')}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty&&backupReady)makeBackup()});
function validBackup(v){
 const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const ids=a=>Array.isArray(a)&&a.every(x=>typeof x==='string'&&idFormat.test(x));
 if(!record(v)||!record(v.prefs))return false;
 for(const [k,x] of Object.entries(v)){
  if(!dataKey.test(k))return false;
  if(k==='prefs'&&(!record(x)||!validPersonal(x)||
   x?.transitions!==undefined&&!['normal','fast','off'].includes(x.transitions)||
   x?.feedback!==undefined&&!['normal','gentle'].includes(x.feedback)||
   x?.autoEco!==undefined&&![0,20,30,50].includes(x.autoEco)||
   x?.idleMotion!==undefined&&typeof x.idleMotion!=='boolean'))return false;
  if(k==='prefs'&&x?.backgroundMotion!==undefined&&!['auto','eco','off'].includes(x.backgroundMotion))return false;
  if(k==='prefs'&&(![20,24,28,32].includes(x.fontsize)||!Number.isInteger(x.sort)||!sortNames[x.sort]||typeof x.screen!=='boolean'||typeof x.dark!=='boolean'))return false;
  if(k==='libraryView'&&!validLibraryView(x))return false;
  if(k.startsWith('shelfOrder.')&&!shelfOrders[k.slice(11)].includes(x))return false;
  if(k==='labels'&&(!record(x)||Object.entries(x).some(([id,v])=>!idFormat.test(id)||!validLabel(v))))return false;
  if(k==='rules'&&(!Array.isArray(x)||!x.every(validRule)))return false;
  if(k==='trims'&&(!record(x)||Object.entries(x).some(([id,v])=>!idFormat.test(id)||!Number.isInteger(v)||v< -18||v>6)))return false;
  if(k==='lyricStyles'&&(!record(x)||Object.entries(x).some(([id,v])=>!idFormat.test(id)||!validStyle(v))))return false;
  if(k==='audioPrefs'&&(!record(x)||typeof x.eq!=='boolean'||typeof x.level!=='boolean'||![-1,0,2,4,6,8,10].includes(x.fade)||!Array.isArray(x.bands)||x.bands.length!==5||x.bands.some(n=>!Number.isInteger(n)||Math.abs(n)>10)))return false;
  if(k==='routes'&&(!record(x)||Object.entries(x).some(([key,n])=>!/^[a-f0-9]{32}$/.test(key)||!Number.isInteger(n)||Math.abs(n)>2000)))return false;
  if(k==='demo'&&typeof x!=='boolean'||k==='likes'&&!ids(x))return false;
  if(k==='lists'&&(!Array.isArray(x)||!x.every(l=>record(l)&&typeof l.name==='string'&&ids(l.ids)&&validDesign(l))))return false;
  if(k==='marks'&&(!record(x)||Object.entries(x).some(([id,a])=>!idFormat.test(id)||!Array.isArray(a)||!a.every(validMark))))return false;
  if(k.startsWith('sets.')&&(!Array.isArray(x)||!x.every(validSet)))return false;
  if(k.startsWith('practice.')&&!validPractice(x))return false;
  if(k.startsWith('review.')&&(!Array.isArray(x)||x.length>500||x.some(r=>!record(r)||!Number.isSafeInteger(r.at)||r.at<0||typeof r.note!=='string'||r.note.length>180)))return false;
  if(!lyricRecord(k,x))return false;
 }
 return true;
}
function replaceValues(v){
 const obsolete=recordKeys().filter(k=>dataKey.test(k)&&!(k in v));
 // Shrink existing values first to avoid running out of space mid-restore.
 const entries=Object.entries(v).sort(([a,x],[b,y])=>
  (JSON.stringify(x).length-(recordValue(a)?.length||0))-(JSON.stringify(y).length-(recordValue(b)?.length||0)));
 if(!writeRecords(Object.fromEntries(entries),obsolete,false))throw Error('restore failed');
 checkpoint('',null);transientDrafts.clear();pendingDraft=null;shelfCache=null;
}
let retrySlot=false,retryFull=false,backupJob=null,backupSequence=0;
function resumeBackup(failed=true){
 if(pendingRestore||rollback)return;
 if(failed)retrySlot=true;
 if(dirty)scheduleBackup()
}
function revert(reason){
 rollback=null;pendingRestore=null;$('busy').hidden=true;
 resumeBackup();
 toast((reason||'복구에 실패해 기존 설정을 유지했습니다.')+(dirty?' 변경 사항은 자동으로 다시 백업합니다.':''))
}
function restoreValues(current,incoming,parts){
 const section=k=>['prefs','routes','audioPrefs','demo','lyricStyles','trims'].includes(k)||k.startsWith('shelfOrder.')?'settings':['likes','marks','lists','rules','labels','libraryView'].includes(k)?'lists':(k.startsWith('practice.')||k.startsWith('sets.'))?'practice':'edits';
 const next={...current};
 for(const k of Object.keys(next))if(parts[section(k)]&&section(k)!=='practice'&&!(k.startsWith('shelfOrder.')&&!(k in incoming)))delete next[k];
 for(const [k,v] of Object.entries(incoming))if(parts[section(k)])next[k]=v;
 if(next.prefs?.pinSequence)next.prefs=withoutOrphanPins(next.prefs,next.lists);
 // Full replacement assigns a new stamp even to untouched drafts. Never
 // attach by matching raw text alone, or carry a stale numeric version.
 for(const [key,d] of Object.entries(next))if(key.startsWith('tap.')&&d?.source){
  const {bound,...tap}=d;
  // Older in-place timing sessions can predate the creation of any
  // draft row. Preserve only the live source stamp on a partial restore.
  // The editor still checks exact raw text before showing these times.
  const unchanged=!parts.edits&&!parts.lyrics&&next[tap.source]===undefined&&
   tap.version!=null&&tap.version===sourceVersion(tap.source);
  const linked=unchanged||bound===true&&tap.version!=null&&next[tap.source]===tap.raw;
  next[key]={...tap,bound:linked,version:linked?generation+1:null}
 }
 return next;
}
let readingBackup=null,readSequence=0;
function requestBackup(index,date){
 if(readingBackup||pendingRestore||rollback||sheetType!=='backup')return;
 if(backupJob)return toast('백업 저장이 끝난 후 다시 선택하세요.');
 const ticket=Date.now()+'-'+(++readSequence);
 readingBackup={ticket,label:index<0?'가져온 ZIP':(index>=2?'복구 실패 후 자동 백업 '+(index-1):index?'이전':'최근')+' · '+when(date)};
 for(const b of $('content').querySelectorAll('button'))b.disabled=true;
 $('content').append(node('p','','백업을 읽는 중입니다. 닫으면 취소됩니다.'));
 send(index<0?'importBackup':'restore',{index,date,ticket})
}
function offerRestore(msg,previous=null){
 if(msg.values&&typeof msg.values==='object')normalizeEdits(msg.values);
 if(!validBackup(msg.values))return toast('이 버전에서 읽을 수 없는 백업입니다.');
 const box=sheet('선택 복구','restore'),parts={};
 if(msg.label)box.append(node('h3','',msg.label));
 box.append(node('p','','선택한 설정·목록·가사 편집본은 백업 시점으로 돌아갑니다. 곡 정보·표지·연습 설정은 백업에 있는 항목만 덮어씁니다. 복구 전 현재 상태를 자동 백업합니다.'));
 const all=btn('선택 해제',()=>{const on=Object.values(parts).some(Boolean);for(const b of box.querySelectorAll('.pick'))if(on===b.classList.contains('chosen'))b.click()});
 group(box).append(all);
 for(const [key,label] of [['library','보관함에 추가 · '+msg.songs+'곡'],['lyrics','비어 있는 연결 가사 채우기'],['info','수정한 곡 정보'],['art','직접 지정한 표지'],['history','편집 이력과 이름 붙인 버전 합치기'],['edits','가사 편집본과 임시 저장'],['practice','곡별 연습 설정'],['lists','목록·좋아요·북마크·별점·태그·보관함 정리'],['settings','화면·정렬·곡별 가사 모양·음향·기기별 보정']]){
  const b=btn(label,()=>{parts[key]=!parts[key];markPick(b,parts[key]);all.textContent=Object.values(parts).some(Boolean)?'선택 해제':'모두 선택'},'check','action pick');
  parts[key]=previous?!!previous[key]:true;markPick(b,parts[key]);box.append(b);
 }
 box.append(node('p','','보관함을 제외하면 곡 정보, 표지, 연결 가사와 이력은 기기에 있는 곡에만 적용됩니다. 다른 기기에서는 음악 폴더를 다시 연결하세요.'));
 group(box).append(btn('선택 항목 복구',()=>{
  if(!Object.values(parts).some(Boolean))return toast('복구할 항목을 선택하세요.');
  confirmSheet((msg.label?msg.label+'\n':'')+'선택한 '+Object.values(parts).filter(Boolean).length+'개 항목을 복구할까요?',()=>{
   try{
    if(pendingRestore||rollback)return;
    clearTimeout(backupTimer);
    // Protect the selected source even if validation fails before staging.
    if(Android.protectBackups?.()===false)throw Error('원본 보호 상태를 저장할 수 없어 복구를 중단했습니다. 저장 공간을 확인하세요.');
    const current=checkSnapshot(values()),next=checkSnapshot(restoreValues(current,msg.values,parts),true);
    if(JSON.stringify(Object.fromEntries(Object.entries(next).map(([k,v])=>[k,JSON.stringify(v)]))).length>32000000)
     throw Error('복구 후 저장 용량 한도를 넘습니다. 항목을 다시 선택해 주세요.');
    pendingRestore={values:next,parts,generation,ticket:msg.ticket};
    submitBackup(current,{restorePoint:true,ticket:msg.ticket});
    $('busy').textContent='백업을 복구하고 있습니다…';$('busy').hidden=false;
   }catch(e){offerRestore(msg,parts);revert(e.message)}
  },'restoreConfirm',()=>offerRestore(msg,parts));
 },'undo','accent'));
}
const when=ms=>new Date(ms).toLocaleString('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
function backups(){
 const box=sheet('백업 및 복구','backup');
 box.append(node('p','','일반 백업은 최근 2개를 보관합니다. 복구 실패 후에는 빈칸에만 사본을 최대 3개까지 저장합니다. 복구를 완료하거나 직접 교체를 확인할 때까지 기존 사본을 보호합니다.'));
 if(retrySlot&&!dates.slice(2).some(Boolean))box.append(node('p','','기존 백업 보호 중 · 다음 변경 내용은 별도 사본으로 저장합니다.'));
 if(!retryFull&&dates.slice(2).some(Boolean))box.append(node('p','','복구용 사본 보호 중 · ZIP 내보내기로 현재 상태를 따로 저장할 수 있습니다.'));
 if(retryFull)box.append(node('p','','복구용 사본 3개를 보호하기 위해 자동 백업을 일시 중지했습니다. ZIP 내보내기로 현재 상태를 따로 저장할 수 있습니다. 복구를 마치거나 지금 백업을 눌러 사본 교체를 확인하세요.'));
 const g=group(box);g.append(btn('지금 백업',()=>makeBackup(false,true),'save','accent'),btn('ZIP 내보내기',()=>makeBackup(true)));
 box.append(node('h3','','기기에서 복구'));
 dates.forEach((d,i)=>{if(d)action(box,(i>=2?'복구 실패 후 자동 백업 '+(i-1)+'  ·  ':i?'이전  ·  ':'최근  ·  ')+when(d),'undo',()=>requestBackup(i,d))});
 action(box,'백업 ZIP 가져오기','folder',()=>requestBackup(-1,0));
 box.append(node('p','','곡 정보, 직접 지정한 표지, 연결 가사, 편집 이력, 연습 설정, 좋아요, 북마크와 목록이 포함됩니다. 음원은 별도로 보관하세요.'));
}
function diagnostics(info){
 const box=sheet('오류 진단 기록');
 box.append(node('p','','Android API '+info.sdk+'  ·  음악 '+info.songs+'곡  ·  다시 연결 필요 '+info.unavailable+'곡\n앨범 이미지 캐시 '+(info.artCacheBytes/1048576).toFixed(1)+' MB'));
 action(box,'진단 보고서 내보내기 · JSON','save',()=>send('report'));
 box.append(node('p','','곡명, 경로, 가사, 기기 이름은 기록하지 않습니다. 최근 80건까지 기기에만 저장합니다.'));
 if(!info.events.length)box.append(node('h3','','기록된 이벤트가 없습니다.'));
 const events=info.events.filter((e,i,all)=>!(e.event==='operation_error'&&i>0&&all[i-1].event!=='operation_error'&&e.time-all[i-1].time<500)).reverse();
 const recent=events.find(e=>e.event!=='storage_change'&&helpEvents[e.event]);
 if(recent){
  const key=recent.event;
  if(key.startsWith('update_'))action(box,'앱 업데이트 열기','down',()=>updatePanel());
  else if(/^(backup|export|restore)/.test(key))action(box,'백업 및 복구 열기','save',backups);
  else if(key!=='operation_error')action(box,'보관함 관리 열기','folder',libraryTools);
 }
 for(const e of events){
  const [title,help]=helpEvents[e.event]||helpEvents.operation_error;
  box.append(node('h3','',title+'  ·  '+when(e.time)),node('p','',help));
 }
}
function syncDevice(){
 const box=sheet('출력 기기 싱크','route');
 box.append(node('h3','',routeLabel||'음악을 재생해 출력 기기를 확인하세요.'));
 if(!route){action(box,'재생 시작','play',()=>send('play'));return}
 const ms=routes[route]||0,device=route;
 const status=node('h3','',signed(ms)),slider=node('input');
 slider.type='range';slider.min=-2000;slider.max=2000;slider.step=10;slider.value=ms;
 slider.className='syncRange';slider.setAttribute('aria-label','출력 기기 보정 밀리초');
 const preview=val=>{if(device!==route)return;routePreview={device,val};status.textContent=signed(val);paint(true)};
 slider.oninput=()=>preview(+slider.value);
 slider.onchange=()=>{if(device===route)adjust(+slider.value)};
 box.append(status,slider);
 const adjust=n=>{if(device!==route)return;pulse(true);const next={...routes,[device]:clamp(n,-2000,2000)};
  if(store('routes',next))routes=next;syncDevice();paint(true)};
 const directions=group(box);
 directions.append(btn('가사가 빨라요',()=>adjust(ms+50)),btn('가사가 늦어요',()=>adjust(ms-50)));
 const compare=btn('보정 전후 비교',()=>{
  if(routePreview){routePreview=null;status.textContent=signed(ms);compare.textContent='보정 전후 비교';paint(true)}
  else{preview(0);compare.textContent='저장한 보정값 듣기'}
 });
 compare.disabled=!ms;box.append(compare,node('p','','방향 버튼은 50ms씩 조절합니다. 비교할 때만 일시적으로 보정을 끕니다.'));
 const big=group(box);big.append(btn('−100',()=>adjust(ms-100)),node('b','',signed(ms)),btn('+100',()=>adjust(ms+100)));
 const fine=group(box);fine.append(btn('−10 ms',()=>adjust(ms-10)),btn('초기화',()=>adjust(0)),btn('+10 ms',()=>adjust(ms+10)));
 box.append(node('p','','소리보다 가사가 먼저 보이면 +를 누르세요. 기기별로 표시와 시간 찍기에 반영합니다. 내보내는 LRC에는 이 값이 들어가지 않습니다.'));
 const sample=node('p','sample',$('caption').textContent);sample.id='sample';box.append(sample);
 action(box,playing?'일시 정지':'재생',playing?'pause':'play',toggle);
}
function libraryTools(){
 const box=sheet('보관함 관리'),lost=tracks.filter(t=>t.missing);
 box.append(node('p','',tracks.filter(t=>!isDemo(t)).length+'곡  ·  다시 연결 필요 '+lost.length+'곡\n앱을 열거나 저장장치 상태가 바뀌면 선택한 폴더를 다시 확인합니다.'));
 action(box,'지금 새로고침','undo',()=>{closeSheet();send('refresh')});
 action(box,'휴대폰 · SD 카드 · USB 폴더 연결','folder',()=>{closeSheet();send('folder')});
 action(box,'보관함 정리 · 정보와 표지','list',organizer);
 action(box,'중복 음원 검사','search',()=>duplicatePanel());
 if(lost.length){
  action(box,'이동·이름 변경된 곡 일괄 연결','locate',repairPreview);
  box.append(node('h3','','저장장치를 연결하거나 곡을 눌러 파일을 다시 지정하세요.'));
  pageActions(box,lost,t=>action(box,titleOf(t),'locate',()=>reconnect(t)));
 }
}
function pageActions(box,items,draw){
 let n=0;
 function page(){
  const end=Math.min(n+50,items.length);
  while(n<end)draw(items[n++]);
  if(n<items.length){const more=action(box,'더 보기','down',()=>{more.remove();page()})}
 }
 page();
}
function reconnect(t){
 const pick=()=>{closeSheet();send('relink',{id:t.id})};
 if(t.temporary)return confirmSheet((t.missing?'파일을 다시 읽으려면 권한이 필요합니다.':'현재는 임시로만 파일을 읽을 수 있습니다.')+' 「'+t.title+'」을 계속 사용하려면 같은 파일을 다시 선택해 주세요. 기존 가사와 편집본, 재생목록은 유지됩니다.',pick);
 if(!t.missing)return confirmSheet('「'+t.title+'」에 연결할 음원을 선택하세요. 기존 가사, 편집본과 목록은 유지됩니다.',pick);
 const box=sheet('음원 다시 연결');
 box.append(node('p','','「'+t.title+'」의 가사와 목록을 유지합니다. 파일을 옮겼다면 새 위치를 선택하세요.'));
 action(box,'파일에서 직접 찾기','folder',pick);
 const protectedIDs=protectedSongs();
 const matches=tracks.filter(x=>!isDemo(x)&&!x.missing&&!x.manual&&!x.edited&&!x.custom&&!protectedIDs.has(x.id)&&t.duration===x.duration&&x.bytes===t.bytes);
 if(matches.length){
  box.append(node('h3','','보관함에 있는 같은 크기와 길이의 곡'));
  pageActions(box,matches,x=>action(box,titleOf(x),'note',()=>confirmSheet('「'+x.title+'」의 파일을 「'+t.title+'」에 연결할까요? 두 항목이 하나로 합쳐집니다. 같은 음원인지 확인하세요.',()=>send('adopt',{id:t.id,from:x.id}))));
 }
}
// Keep the visible window plus overscan. The spacers preserve native scrollbar geometry.
function windowRows(root,items,draw,top,library=false){
 const height=library?68:56;
 let range='',pending=false;
 const paintRows=()=>{
  pending=false;if(root.onscroll!==scroll)return;
  const columns=library&&!musicLayout()&&!splitView()&&matchMedia('(min-width:720px) and (min-height:630px)').matches?2:1;
  const rows=Math.ceil(items.length/columns);
  const first=Math.min(Math.max(0,rows-12),Math.max(0,Math.floor(top/(height*6))*6-10));
  const end=Math.min(rows,first+Math.ceil((root.clientHeight||innerHeight)/height)+24);
  const key=[first,end,columns].join('-');if(key===range)return;
  range=key;
  const frag=document.createDocumentFragment();
  const space=count=>{const div=node('div');div.style.cssText='grid-column:1/-1;height:'+count*height+'px';frag.append(div)};
  space(first);
  for(let i=first*columns;i<Math.min(items.length,end*columns);i++){
   const row=draw(items[i],i);if(!row)continue;
   row.style.height=height+'px';frag.append(row);
  }
  space(rows-end);
  root.replaceChildren(frag);
 };
 const scroll=()=>{top=root.scrollTop;if(!pending){pending=true;requestAnimationFrame(paintRows)}};
 root.onscroll=scroll;paintRows();root.scrollTop=top;
}
const trims=pref('trims',{}),labels=pref('labels',{}),rules=pref('rules',[]),lyricStyles=pref('lyricStyles',{});
const sortNames=['추가한 순서','곡 이름순','아티스트순','최근 추가순','앨범순','별점 높은 순','짧은 곡부터','긴 곡부터','파일 이름순'];
const normalizeTerm=value=>value.trim().normalize('NFC').toLowerCase();
function splitTags(value){
 const map=new Map();
 for(const part of value.split(/[,，\n]+/)){
  const name=part.trim().replace(/^#+/,'').trim().normalize('NFC');
  if(name&&!map.has(normalizeTerm(name)))map.set(normalizeTerm(name),name);
 }
 return [...map.values()];
}
const validTags=tags=>Array.isArray(tags)&&tags.length<=24&&tags.every(s=>typeof s==='string'&&s.trim()&&s.length<=30);
const validLabel=x=>!!x&&Number.isInteger(x.rating)&&x.rating>=0&&x.rating<=5&&validTags(x.tags);
const validRule=x=>validLabel(x)&&typeof x.name==='string'&&x.name.trim()&&x.name.length<=55&&typeof x.all==='boolean'&&typeof x.query==='string'&&x.query.length<=120;
const validStyle=x=>!!x&&[0,20,24,28,32,36,40].includes(x.size)&&['auto','left','center','right'].includes(x.align);
function setEntry(map,key,id,value){
 const updated={...map};if(value)updated[id]=value;else delete updated[id];
 if(!store(key,updated))return false;
 if(value)map[id]=value;else delete map[id];if(map===labels)shelfCache=null;return true;
}
function tagChoices(items){
 const tags=new Map();
 for(const t of items)for(const tag of recordingLabels(t.id)?.tags||[])tags.set(normalizeTerm(tag),tag);
 return [...tags.values()].sort(collator.compare);
}
function labelPanel(t){
 const data=labels[t.id]||{rating:0,tags:[]},box=sheet('별점과 태그','label',[t.id]);
 box.append(node('h3','',titleOf(t)));
 const siblings=registrationGroups.get(recordingId(t.id));
 if(siblings){
  box.append(node('p','','별점과 태그는 이 등록에만 저장됩니다. 검색과 목록에서는 같은 파일의 태그와 가장 높은 별점을 함께 표시합니다.'));
  for(const key of siblings){
   const other=lookup(key);if(key===t.id||!visibleEntry(other)||!labels[key])continue;
   const label=labels[key];
   action(box,(other.sameAs?'이전 등록':'현재 등록')+' · '+[label.rating?'★ '+label.rating:'',...label.tags.map(tag=>'#'+tag)].filter(Boolean).join(' '),'tag',()=>labelPanel(other))
  }
 }
 const stars=group(box),hint=node('p'),tags=node('input');stars.classList.add('rating');
 let rating=data.rating;
 function rate(n){
  rating=n;hint.textContent=n?n+'점':'평가 안 함';
  [...stars.children].forEach((b,i)=>{b.classList.toggle('lit',i<n);b.setAttribute('aria-pressed',i<n)});
 }
 for(let n=1;n<=5;n++){const b=btn('★',()=>rate(rating===n?0:n));b.setAttribute('aria-label',n+'점');stars.append(b)}
 rate(rating);box.append(hint,node('h3','','태그 · 쉼표로 구분'),tags);
 tags.placeholder='예) 산책, 듀엣, 연습 중';tags.value=data.tags.join(', ');tags.setAttribute('aria-label','태그');
 group(box).append(btn('초기화',()=>{rate(0);tags.value=''}),btn('저장',()=>{
  const value={rating,tags:splitTags(tags.value)};
  if(!validLabel(value))return toast('태그는 곡당 24개, 각각 30자까지 입력할 수 있습니다.');
  if(setEntry(labels,'labels',t.id,rating||value.tags.length?value:null)){closeSheet();renderLibrary(true);toast('별점과 태그를 저장했습니다.')}
 },'check','accent'));
 const existing=tagChoices(tracks);
 if(existing.length){
  box.append(node('h3','','사용 중인 태그'));const chips=node('div','chips');box.append(chips);
  pageActions(chips,existing,tag=>chips.append(btn('#'+tag,()=>{
   const list=splitTags(tags.value),i=list.findIndex(x=>normalizeTerm(x)===normalizeTerm(tag));
   if(i<0)list.push(tag);else list.splice(i,1);tags.value=list.join(', ');
  })));
 }
}
function trackMatches(t,q){
 return !q||t.search.includes(q)||(recordingLabels(t.id)?.tags||[]).some(s=>normalizeTerm(s).includes(q));
}
function matchesRule(t,rule){
 const data=recordingLabels(t.id);
 if((data?.rating||0)<rule.rating||!trackMatches(t,normalizeTerm(rule.query)))return false;
 if(!rule.tags.length)return true;
 const actual=(data?.tags||[]).map(normalizeTerm);
 return rule.tags[rule.all?'every':'some'](tag=>actual.includes(normalizeTerm(tag)));
}
function sortLibrary(items,sort){
 const title=(a,b)=>collator.compare(a.title,b.title);
 if(sort===3)return items.reverse();
 const cmp=[null,title,(a,b)=>collator.compare(a.artist,b.artist),null,(a,b)=>collator.compare(a.album,b.album),
  (a,b)=>(recordingLabels(b.id)?.rating||0)-(recordingLabels(a.id)?.rating||0),(a,b)=>a.duration-b.duration,
  (a,b)=>b.duration-a.duration,(a,b)=>collator.compare(a.file||a.title,b.file||b.title)][sort];
 if(cmp)items.sort((a,b)=>cmp(a,b)||title(a,b));return items;
}
function openRule(rule,parent=null){
 const originTab=parent?musicDestination():undefined;
 closeSheet();chooseView('library');tab=tab===3?3:4;inside={name:rule.name,rule,storedRule:rules.includes(rule),parent,originTab};$('query').value='';$('searchbox').hidden=true;renderLibrary();
}
function rulePanel(rule=null){
 const box=sheet(rule?'스마트 목록 편집':'별점 · 태그 필터','filter');
 const v={rating:0,tags:[],query:$('query').value.trim().slice(0,120),all:true,...rule};
 const selected=new Map(v.tags.map(x=>[normalizeTerm(x),x])),rating=node('select'),q=node('input'),name=node('input');
 q.type='search';q.placeholder='곡, 아티스트, 앨범, 태그';q.maxLength=120;q.value=v.query;
 name.placeholder='스마트 목록 이름';name.maxLength=55;name.value=rule?.name||'';
 rating.setAttribute('aria-label','최소 별점');
 for(let i=0;i<=5;i++)rating.append(new Option(i?'★ '+i+(i<5?'점 이상':'점'):'모든 별점',i));
 rating.value=v.rating;
 const mode=node('select');mode.append(new Option('태그 모두 포함','all'),new Option('하나 이상 포함','any'));mode.value=v.all?'all':'any';mode.setAttribute('aria-label','태그 조건');
 box.append(q);group(box).append(rating,mode);
 const chips=node('div','chips');box.append(chips);
 const tags=splitTags([...v.tags,...tagChoices(collection)].join(','));
 if(!tags.length)chips.append(node('p','','곡 옆의 더 보기에서 별점과 태그를 먼저 등록해 보세요.'));
 const read=()=>({name:name.value.trim(),rating:+rating.value,all:mode.value==='all',tags:[...selected.values()],query:q.value.trim()});
 const view=btn('결과 보기',()=>{const choice=read();choice.name=choice.name||'필터 결과';openRule(choice)},'search');
 const update=()=>{const choice=read();view.lastChild.textContent=collection.filter(t=>matchesRule(t,choice)).length+'곡 보기'};
 pageActions(chips,tags,tag=>{
  const k=normalizeTerm(tag),b=btn('#'+tag,()=>{
   if(selected.has(k))selected.delete(k);else if(selected.size<24)selected.set(k,tag);else return toast('태그는 24개까지 선택할 수 있습니다.');
   markPick(b,selected.has(k));update();
  });markPick(b,selected.has(k));chips.append(b);
 });
 q.oninput=rating.onchange=mode.onchange=update;
 box.append(node('h3','','조건을 저장하면 곡이 자동으로 갱신됩니다.'),name);
 group(box).append(view,btn('조건 저장',()=>{
  const value=read();
  if(!validRule(value))return toast('스마트 목록 이름을 입력하세요.');
  const index=rules.indexOf(rule),next=rules.slice();
  if(next.some((r,i)=>i!==index&&normalizeTerm(r.name)===normalizeTerm(value.name)))return toast('이미 있는 이름입니다.');
  next[index<0?next.length:index]=value;
  if(store('rules',next)){
   if(index>=0)Object.assign(rule,value);else rules.push(value);
   const parent=inside?.rule===rule&&rule?inside.parent:snapshotShelf();
   openRule(index>=0?rule:value,parent)
  }
 },'save','accent'));update();
}
function smartRows(box){
 for(const r of rules){
  const row=node('div','row'),b=btn('',()=>openRule(r),'list','track');
  b.append(desc(r.name,[r.rating?'★ '+r.rating+' 이상':'',...r.tags.map(t=>'#'+t),r.query].filter(Boolean).join(' · ')||'모든 곡'));
  row.append(b,iconBtn('pen','필터 편집',()=>rulePanel(r)),iconBtn('trash','조건 삭제',()=>confirmSheet('「'+r.name+'」의 저장 조건을 삭제할까요?',()=>{
   if(store('rules',rules.filter(x=>x!==r))){rules.splice(rules.indexOf(r),1);if(inside?.rule===r)restoreShelf(snapshotShelf());else renderLibrary(true)}
  })));box.append(row);
 }
}
function combineLists(){
 const box=sheet('목록 복제 · 병합','combine'),chosen=new Set(),name=node('input');
 name.placeholder='새 목록 이름';name.maxLength=55;box.append(name);
 const save=btn('새 목록 저장',()=>{
  if(!chosen.size)return toast('원본 목록을 선택하세요.');
  const ids=chosen.size===1?[...chosen][0].ids.slice():[...new Set([...chosen].flatMap(l=>l.ids))],title=name.value.trim()||([...chosen][0].name.slice(0,46)+(chosen.size>1?' 병합':' 복사본'));
  const {artId,picture}=chosen.size===1?[...chosen][0]:{};
  saveList(null,title,ids,{artId,picture});
 },'save','accent');
 group(box).append(save);box.append(node('p','','하나를 선택하면 복제합니다. 여러 목록을 합치면 같은 음원은 한 번만 재생하고 가사 버전은 각각 보존합니다.'));
 const buttons=new Map();
 for(const list of lists){
  const b=btn(list.name,()=>{
   if(chosen.has(list))chosen.delete(list);else chosen.add(list);
   const order=[...chosen];for(const [l,button] of buttons){
    const index=order.indexOf(l);markPick(button,index>=0);button.lastChild.textContent=(index<0?'':(index+1)+' · ')+l.name;
   }
   save.lastChild.textContent=chosen.size>1?'선택한 목록 병합':'목록 복제';
  },'check','action pick');buttons.set(list,b);box.append(b);
 }
}
function rememberTerm(query){
 const s=query.trim().slice(0,120);if(!s)return;
 const next=[s,...pref('recentQueries',[]).filter(t=>normalizeTerm(t)!==normalizeTerm(s))].slice(0,12);
 try{localStorage.setItem('recentQueries',JSON.stringify(next))}catch{}
}
function previousSearches(){
 const box=sheet('최근 검색어'),terms=pref('recentQueries',[]);
 // Keep the visible suggestions behind the dialog in sync with its list.
 if($('shelf').querySelector('.searchHistory'))searchSuggestions();
 const bar=group(box);
 bar.append(btn('별점 · 태그',()=>rulePanel(),'sort'),btn('북마크',findMarks,'locate'));
 if(!terms.length)box.append(node('p','','보관함에서 검색 후 엔터를 누르거나 결과를 재생하면 이곳에 저장됩니다.'));
 for(const term of terms){
  const r=node('div','row');
  r.append(btn(term,()=>{closeSheet();$('query').value=term;rememberTerm(term);renderLibrary()},'clock','track'),
   iconBtn('close','기록 삭제',()=>{localStorage.setItem('recentQueries',JSON.stringify(terms.filter(s=>s!==term)));previousSearches()}));box.append(r);
 }
 if(terms.length)action(box,'기록 모두 지우기','trash',()=>confirmSheet('최근 검색어를 모두 지울까요?',()=>{localStorage.removeItem('recentQueries');previousSearches()}));
}
function findMarks(){
 const box=sheet('모든 북마크','markSearch'),search=node('input'),results=node('div');
 search.placeholder='북마크 이름, 메모, 곡, 아티스트';search.type='search';box.append(search,results);
 let entries=[];
 function refresh(){
 entries=[];
 for(const [key,list] of Object.entries(marks)){
  const owner=lookup(key);if(!recordingVisible(owner)||deletedRegistrations.has(key))continue;
  const main=libraryEntry(owner),t=owner.missing&&!main.missing?main:owner;
  for(const m of list)entries.push({key,t,m,at:markTime(m),text:normalizeTerm([titleOf(owner),owner.album,titleOf(main),main.album,m.name,m.note,clock(markTime(m),true)].join(' '))});
 }
 draw()
 }
 function draw(){
  const q=normalizeTerm(search.value),found=entries.filter(x=>x.text.includes(q));
  results.replaceChildren(node('h3','',found.length+'개'));
  pageActions(results,found,({key,t,m,at})=>{
   const b=action(results,'','locate',()=>{
    if(!b.isConnected||lookup(t.id)!==t||!marks[key]?.includes(m)||!recordingVisible(lookup(key))||deletedRegistrations.has(key)||deletedRegistrations.has(t.id)){
     if(sheetType==='markSearch')refresh();
     return
    }
    if(t.missing)return reconnect(t);
    if(id!==t.id){pendingLyric={id:t.id,at};startTrack(t,appendRecordings([t.id],queue).map(lookup).filter(Boolean))}
    else{closeSheet();chooseView('player');seekResult(at)}
   });
   b.append(desc((m.name||t.title)+' · '+clock(at,true),[titleOf(t),m.note].filter(Boolean).join('  ·  ')));
  });
 }
 search.oninput=draw;search.refreshMarks=refresh;refresh();
}
function refreshCatalogSheet(){
 if(sheetType==='listConflict'||sheetType==='listConfirm')$('content').refreshImport?.();
 if(sheetType==='markSearch')$('content').querySelector('input')?.refreshMarks?.();
 if(sheetType==='listExport')$('content').refreshExport?.()
}
function styleForSong(){
 const box=sheet('이 곡의 가사 모양','styleSong'),v={size:0,align:'auto',...lyricStyles[id]};
 box.append(node('h3','',song.title));
 const preview=node('div','verseSample',lineText(doc.rows[currentRow()]?.text||'가사 미리 보기')||'가사 미리 보기');
 box.append(preview);
 const buttons=[];
 function draw(){
  preview.style.fontSize=(v.size||prefs.fontsize)+'px';preview.style.textAlign=v.align==='auto'?'left':v.align;
  for(const [key,value,b] of buttons){b.classList.toggle('on',v[key]===value);b.setAttribute('aria-pressed',v[key]===value)}
 }
 for(const [key,title,options] of [['size','글자 크기',[[0,'기본'],...[20,24,28,32,36,40].map(n=>[n,String(n)])]],['align','정렬',[['auto','기본'],['left','왼쪽'],['center','가운데'],['right','오른쪽']]]]){
  box.append(node('h3','',title));const g=group(box);
  for(const [value,label] of options){const b=btn(label,()=>{v[key]=value;draw()});g.append(b);buttons.push([key,value,b])}
 }
 draw();box.append(node('p','','기본 정렬에서는 듀엣 파트별로 정렬합니다.'));
 group(box).append(btn('기본값',()=>{v.size=0;v.align='auto';draw()}),btn('이 곡에 저장',()=>{
  if(setEntry(lyricStyles,'lyricStyles',id,v.size||v.align!=='auto'?v:null)){applySongStyle();closeSheet();paint(true)}
 },'save','accent'));
}
// WebView scales text without scaling the surrounding CSS layout. Measure
// it on a neutral probe, without changing zoom or any controls outside the lyrics.
let lyricZoom=0;
function measureLyricZoom(){
 const probe=document.createElement('span');
 probe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;font-size:100px;line-height:1;contain:strict;width:0;height:0';
 probe.setAttribute('aria-hidden','true');document.body.append(probe);
 const zoom=parseFloat(getComputedStyle(probe).fontSize)/100;probe.remove();
 return Number.isFinite(zoom)&&zoom>0?zoom:1;
}
function applySongStyle(){
 const v=lyricStyles[id],root=$('lines');
 const size=v?.size||prefs.fontsize;
 if(!lyricZoom)lyricZoom=measureLyricZoom();
 root.style.setProperty('--font',size+'px');
 // Retain enlarged system text for accessibility. A song-specific size is explicit.
 root.style.setProperty('--row-size',size/(v?.size?lyricZoom:Math.min(1,lyricZoom))+'px');
 root.style.setProperty('--row-spacing',(-.04*size)+'px');
 root.dataset.align=v?.align||'auto';
}
let hitsToken=0,hitRequest=null;
function chooseOccurrence(t,query,results){
 const token=++hitsToken;hitRequest={token,t,query,results};
 const saved=pref('edit.'+t.id,null);
 const box=sheet(t.title,'matches');box.append(node('p','','일치하는 줄을 찾고 있습니다…'));
 if(saved||t.id===id&&loaded)showOccurrences({token,text:saved?.raw??doc.raw});
 else send('lineHits',{id:t.id,token});
}
function showOccurrences(msg){
 const req=hitRequest;
 if(sheetType!=='matches'||!req||req.token!==msg.token)return;
 const {t,query,results}=req,box=sheet(t.title,'matches'),parsed=parseLyrics(msg.text);
 const offset=parsed.adjust+(pref('edit.'+t.id,null)?.delta||0);
 const lines=parsed.rows.filter(r=>lyricQuery(rowText(r)).includes(lyricQuery(query)));
 box.append(node('h3','',t.artist+'  ·  '+lines.length+'줄'));
 if(!lines.length)box.append(node('p','','일치하는 시간 가사가 없습니다. 곡 정보나 시간 없는 텍스트에만 포함된 검색어일 수 있습니다.'));
 pageActions(box,lines,r=>{
  const b=action(box,'','locate',()=>{
   const target={id:t.id,start:r.start,q:query};
   if(t.id===id&&loaded){closeSheet();chooseView('player');jumpToText(target)}
   else{pendingLyric=target;startTrack(t,results)}
   changeMode('lyric');
  });b.append(desc(clock(Math.max(0,r.start+offset),true),rowText(r).replace(/\|\|/g,' · ')));
 });
 action(box,'다시 검색','search',lyricFinder);
}
// Convert between playback position and the displayed lyric clock exactly once.
function displayTime(position){return position-compensation()}
function playbackTime(ms){return ms+compensation()}
function captureLyricTime(position=time){return Math.max(0,displayTime(position))}
function sourceTime(ms){return ms-doc.adjust-delta}
function seekDisplayTime(ms){seekResult(playbackTime(ms))}
function previewLyric(ms,lead){
 if(loopA>=0)send('loop');
 seek(playbackTime(ms)-lead);
 if(!playing)send('play');
}
function seekLyric(row){
 // Invert the display clock. Never write device latency into the LRC file.
 seekDisplayTime(row.start+doc.adjust+delta);
}
function seekResult(ms){
 hold=0;$('follow').hidden=true;
 seek(ms);
}
function jumpToText(target){
 if(target.at!==undefined){seekResult(target.at);return}
 const r=doc.rows.find(r=>r.start===target.start&&lyricQuery(rowText(r)).includes(lyricQuery(target.q)));
 if(r)seekLyric(r);else toast('가사가 바뀌었습니다. 다시 검색하세요.');
}
const collator=new Intl.Collator('ko',{numeric:true});
let searchTimer;
const transientDrafts=new Map(),emergencyVersions=new Map();
// Negative versions identify unsaved source drafts across checkpoint files.
// They cannot collide with SQLite's nonnegative generation numbers.
function emergencyVersion(){
 const pair=crypto.getRandomValues(new Uint32Array(2));
 return -1-(pair[0]&0xfffff)*4294967296-pair[1]
}
function saveDraft(key,value){
 if(!lyricRecord(key,value))return toast('초안 형식을 확인하세요.');
 if(store(key,value)){
  if(transientDrafts.has(key))checkpoint(key,null);
  transientDrafts.delete(key);emergencyVersions.delete(key)
 }else{
  transientDrafts.set(key,value);scheduleBackup();
  let saved=value;
  if(key.startsWith('draft.')&&Android.checkpointAt){
   const token=emergencyVersion();emergencyVersions.set(key,token);
   saved={text:value,token}
  }
  if(!checkpoint(key,saved))toast('초안을 기기 저장소에 쓰지 못했습니다. 내용을 복사한 뒤 여유 공간을 확보하세요.')
 }
}
function readDraft(key){return transientDrafts.get(key)??pref(key,null)}
function releaseDraft(key){
 const ok=!/^(draft|tap|words|line)\./.test(key)||checkpoint(key,null);
 if(pendingDraft===key)pendingDraft=null;transientDrafts.delete(key);emergencyVersions.delete(key);return ok
}
function forget(key){
 if(!writeRecords({},[key]))return false;
 releaseDraft(key);return true
}
let timer;
function toast(s){$('toast').hidden=false;$('toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,2800)}
const backdrop=albumBackdrop($('backdrop'));
const prefs={dark:false,split:false,fontsize:24,screen:false,sort:0,...pref('prefs',{})};
const likes=new Set(pref('likes',[])),lists=pref('lists',[]),marks=pref('marks',{});
let tracks=[],byID=new Map(),collection=[],displayed=[],tab=0,inside=null,showDemos=pref('demo',false),shuffled=false,linear=[];
let id='',song=null,playing=false,time=0,lengthMs=0,queue=[],repeat=0,speed=1,loopA=-1,loopB=-1,timerLeft=0,seeking=false;
let doc=parseLyrics(''),delta=0,undo=[],loaded=false,active=-2,hold=0,view='library',mode='cover',sheetType='',lastFocus;
const titleOf=t=>t.artist+' · '+t.title;
const lookup=key=>byID.get(key);
const ids=items=>items.map(t=>t.id);
const queueTracks=()=>queue.map(lookup).filter(Boolean);
const isDemo=t=>Number.isInteger(t.demo);
const link=t=>t.lyrics||!!pref('edit.'+t.id,null)?.raw;
function updateArtwork(track){
 transitionArt(track);
 backdrop.artwork(track);
}
function art(el,t){
 if(t.id)el.dataset.artId=t.id;else delete el.dataset.artId;
 el.className='art';el.replaceChildren();el.removeAttribute('style');
 if(isDemo(t)&&!t.custom){el.classList.add('stock');el.style.backgroundPosition=(t.demo%3)*50+'% '+(t.demo>2?100:0)+'%'}
 else if(t.cover)el.style.backgroundImage='url("'+(el.id==='cover'?'art':'small')+'/'+t.id+'?v='+t.cover+'")';
 else{el.classList.add('blank');const hue=parseInt(t.id.slice(0,4),16)%360;el.style.backgroundImage='linear-gradient(140deg,hsl('+hue+' 45% 69%),hsl('+(hue+35)+' 46% 30%))';el.append(svg('note'))}
}
function chooseView(name){
 if(name==='library'&&listening){setListening(false);return}
 switchPane(name);
 if(name==='player'){hold=0;requestAnimationFrame(()=>paint(true))}
}
function changeMode(v){switchStage(v)}
// Keep editors tied to explicit targets through transport changes, including
// the confirmation step. Current-track editors still close on a skip.
let sheetTargets=null;
function validateSheetTargets(){
 if(!sheetTargets||sheetTargets.every(k=>lookup(k)&&!deletedRegistrations.has(k)))return true;
 closeSheet();toast('편집할 곡이 보관함에서 삭제되어 작업을 중단했습니다.');return false
}
function closeSheet(){
 if(dirty&&(readingBackup||sheetType==='restore'||sheetType==='restoreConfirm'||sheetType==='backupReplace'))resumeBackup(false);
 $('content').refreshImport=null;$('content').refreshExport=null;readingBackup=null;pendingListPhoto=null;pendingInfo=null;sheetTargets=null;compareState=null;reviewState=null;endPreview();if(sheetType==='lyricAudit')audit=null;if(sheetType==='wave'){waveView=null;send('cancelWave')}$('content').onscroll=null;pendingStamp=null;if($('shade').hidden)return;
 const leaving=bottomMenu()&&moveMenu(true,menuDrag?.dy||0);
 $('shade').hidden=true;sheetType='';resetControls();if(!leaving)$('content').replaceChildren();lastFocus?.focus?.({preventScroll:true})}
function sheet(name,type='menu',targets=null,timeline=null){
 readingBackup=null;
 $('content').refreshImport=null;$('content').refreshExport=null;pendingListPhoto=null;pendingInfo=null;sheetTargets=targets;
 endPreview();
 // A fresh rendering of the same review still owns its outstanding time request.
 const keepStamp=pendingStamp?.id===id&&sheetType===type&&
  (type==='review'||(type==='timeline'&&timeline&&pendingStamp.timeline===timeline));
 if(!keepStamp)pendingStamp=null;
 if(type!=='fileDiff')compareState=null;
 if(type!=='review')reviewState=null;
 if(sheetType==='wave'&&type!=='wave'){waveView=null;send('cancelWave')}
 const entering=$('shade').hidden;
 if(entering)lastFocus=document.activeElement;
 resetMenuMotion();
 if(!entering&&$('sheetTitle').textContent!==name)revealPane($('content'));
 $('shade').hidden=false;sheetType=type;$('sheet').dataset.page=type;$('shade').dataset.page=type;resetControls();$('sheetTitle').textContent=name;
 const box=$('content');box.onscroll=null;box.replaceChildren();box.scrollTop=0;$('close').focus({preventScroll:true});
 if(entering&&(!bottomMenu()||!moveMenu(false)))revealPane(box);
 return box;
}
function action(box,name,ico,fn){const b=btn(name,fn,ico,'action');box.append(b);return b}
function group(box){const g=node('div','group');box.append(g);return g}
function confirmSheet(text,fn,type='menu',cancel=closeSheet){const box=sheet('확인',type,sheetTargets);box.append(node('p','',text));const g=group(box);g.append(btn('취소',cancel),btn('확인',()=>{if(validateSheetTargets()){closeSheet();fn()}},null,'accent'))}
window.goBack=()=>{
 if($('artViewer')){closeZoom();return true}
 if($('sideVeil')){closeSide();return true}
 if(document.querySelector('.swipeTray')){clearTray();return true}
 if(sheetType==='restoreConfirm'){$('content').querySelector('button').click();return true}
 if(sheetType){closeSheet();return true}
 if(immersive){fullLyrics(false);return true}
 if(listening){setListening(false);return true}
 if(mode==='queue'&&!$('player').hidden){changeMode(queueReturn);return true}
 if(view==='player'&&!splitView()){if(mode==='lyric')changeMode('cover');else chooseView('library');return true}
 if(!$('searchbox').hidden){$('clear').click();return true}
 if(musicLayout()&&inside?.hub){visitMusic('home');return true}
 if(inside){exitDetail();return true}
 if(musicLayout()&&searchCategory){restoreShelf(searchCategory);return true}
 if(musicLayout()&&!splitView()){if(tab===5)return false;musicBack();return true}
 if(tab!==0){visitTab(0);return true}
 if(wideLibrary){wideLibrary=false;panes();renderLibrary(true);return true}
 if(splitView()&&mode==='lyric'){changeMode('cover');return true}
 return false;
};
function shuffledCopy(items,first){
 const a=items.filter(k=>k!==first);
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return first?[first,...a]:a;
}
function startTrack(t,items,mix=false){
 if(!$('searchbox').hidden)rememberTerm($('query').value);
 if(!t)return;
 if(pendingLyric&&pendingLyric.id!==t.id)pendingLyric=null;
 if(t.missing)return reconnect(t);
 rememberQueue();closeSheet();linear=playbackKeys(ids(items.filter(item=>!item.missing)),t.id);
 if(!linear.includes(t.id)){
  const slot=linear.findIndex(k=>recordingId(k)===recordingId(t.id));
  if(slot<0)linear.unshift(t.id);else linear[slot]=t.id
 }
 shuffled=mix;
 const q=mix?shuffledCopy(linear,t.id):linear;
 send('open',{id:t.id,queue:q,shuffled,linear:mix?linear:[]});chooseView('player');changeMode(t.lyrics||pref('edit.'+t.id,null)?'lyric':'cover');
}
function toggle(){if(!playing&&song?.missing)return reconnect(song);if(id)send(playing?'pause':'play')}
function seek(ms,tapped=null){
 time=clamp(Math.round(ms),0,lengthMs||Number.MAX_SAFE_INTEGER);
 // Paint the requested line once. An immediate state callback from the bridge
 // must not create a second, forced alignment and cancel the tap in flight.
 if(tapped)paint(true,tapped);
 send('seek',{value:time});
 if(!tapped)paint(true)
}
function favorite(t){
 pulse();
 const next=new Set(likes);changeLiked(next,t.id,!likedRecording(t.id));
 if(!store('likes',[...next]))return;
 likes.clear();for(const k of next)likes.add(k);
 paintHeart();renderLibrary(true);
}
function paintHeart(){const on=likedRecording(id);$('heart').classList.toggle('on',on);$('heart').setAttribute('aria-pressed',on)}
function desc(name,sub){const el=node('span','desc');el.append(node('b','',name),node('small','',sub));return el}
function row(t,items){
 const el=node('div','row');el.dataset.id=t.id;el.classList.toggle('current',sameRecording(t.id,id));
 const rowLabels=recordingLabels(t.id);
 const play=btn('',()=>startTrack(t,items),null,'track'),pic=node('i');art(pic,t);play.append(pic,desc(t.title,t.temporary?(t.missing?'읽기 권한 필요 · 다시 선택':'임시 접근 · 더 보기에서 연결 유지'):t.missing?'연결 끊김  ·  다시 연결':(rowLabels?.rating?'★ '+rowLabels.rating+'  ·  ':'')+t.artist+(rowLabels?.tags.length?'  #'+rowLabels.tags.join(' #'):link(t)?'  ·  가사':'')));
 const compact=detailLayout()&&!inside&&[0,2].includes(tab)&&$('searchbox').hidden;
 const like=iconBtn(compact?'star':'heart','좋아요',()=>favorite(t));
 if(compact){
  like.className='likeStar';
  if(!t.missing&&!t.temporary)play.querySelector('small').textContent=t.artist
 }
 like.classList.toggle('on',likedRecording(t.id));like.setAttribute('aria-pressed',likedRecording(t.id));
 play.holdMenu=()=>trackMenu(t);play.swipeSong=t;
 play.append(node('time','runtime',t.duration?short(t.duration):'—'));
 el.append(play,like,iconBtn('more',t.title+' 더 보기',()=>trackMenu(t)));return el;
}
function goTab(i){
 clearTimeout(searchTimer);songFilter='all';resultKind='all';searchListReturn=null;searchCategory=null;tab=i;inside=null;$('query').value='';$('searchbox').hidden=true;renderLibrary();refreshListening();
}
function renderLibrary(keep=false,saved=null){
 shelfDirty=catalogDirty=false;
 lazyMusicPage.disconnect();queuePlace();syncTabs();$('bar').querySelector('.homeTools')?.remove();
 const root=$('shelf'),top=saved?.top??(keep?(awayScroll??root.scrollTop):0);
 const expanded=saved?.limit??(keep?Number(root.dataset.limit)||0:0);
 const side=saved?.side??(keep?albumPlace(root):0);
 storedRails=tab===5?(saved?.rails??(keep?railPositions():null)):null;
 if($('library').hidden)awayScroll=top;
 root.onscroll=null;root.replaceChildren();root.className='';root.dataset.limit='0';
 const {personal,demo,source,ordered}=shelfIndex(tracks,showDemos,prefs.sort);
 collection=source;
 if(inside?.detail&&!inShelf(lookup(inside.ref))){
  const alt=detailReplacement(inside);
  if(alt)inside.ref=alt.id;
  else if(inside.parent)return restoreShelf(inside.parent);
  else if(musicLayout())return musicGo(inside.originTab||'library');
  else inside=null
 }
 [...$('tabs').children].forEach((b,i)=>{b.classList.toggle('on',tab===i);b.setAttribute('aria-pressed',tab===i)});
 musicChrome();
 const q=normalizeTerm($('query').value);
 let items=q?ordered.filter(t=>trackMatches(t,q)):ordered.slice();
 let albumOrder=null;
 const filtering=tab===0&&!inside&&$('searchbox').hidden;
 $('songFilter').hidden=!filtering;
 $('songFilter').classList.toggle('on',songFilter!=='all');
 $('songFilter').setAttribute('aria-label','노래 필터 · '+songFilters[songFilter]);
 if(filtering&&songFilter!=='all')items=songFilter==='like'?favoriteSongs(items):songFilter==='linked'?lyricSongs(items):items.filter(filterSong);
 if(tab===2)items=favoriteSongs(items);
 if(inside?.detail){
  const ref=lookup(inside.ref);
  const all=detailTracks(ref,inside.detail);
  if(ref)inside.name=ref[inside.detail]||(inside.detail==='album'?'앨범 정보 없음':'아티스트 정보 없음');
  if(ref&&inside.detail==='album'&&detailLayout()){
   albumOrder=orderedAlbum(sortLibrary(all,prefs.sort),ref);
   items=q?albumOrder.filter(t=>trackMatches(t,q)):albumOrder
  }else{
   items=sortLibrary(all.filter(t=>trackMatches(t,q)),prefs.sort);
   if(ref&&inside.detail==='album')items=orderedAlbum(items,ref)
  }
 }
 else if(tab===1&&inside)items=items.filter(t=>albumKey(t)===inside.key);
 if(inside?.feed){
  const songs=liveFeed(inside);
  inside.ids=ids(songs);items=songs.filter(t=>trackMatches(t,q))
 }
 else if(inside?.facet)items=facetItems(inside,items);
 else if(inside?.advanced){
  if(inside.advanced.status==='liked')items=favoriteSongs(items);
  items=items.filter(t=>matchesAdvanced(t,inside.advanced));
  if(inside.advanced.lyrics==="yes")items=lyricSongs(items)
 }
 else if(inside?.rule)items=items.filter(t=>matchesRule(t,inside.rule));
 else if((tab===3||tab===4)&&inside&&!inside.detail&&!inside.hub)items=listItems(inside).filter(t=>trackMatches(t,q));
 const browseOrder=detailLayout()&&!inside&&[0,1,2].includes(tab)&&$('searchbox').hidden;
 if(browseOrder)items=orderForBrowser(items,tab===1);
 displayed=items;$('up').hidden=!inside;
 const tools=$('listTools');tools.replaceChildren();tools.hidden=!inside||!(tab===3||inside.rule||inside.advanced);
 if(inside?.advanced)tools.append(btn('조건 변경',()=>advancedPanel(inside.advanced),'search'),btn('결과 CSV',()=>csvPanel(displayed,true),'save'));
 else if(!tools.hidden){
  tools.append(btn('목록 검색',()=>{$('find').click();$('query').placeholder='이 목록에서 검색'},'search'));
  if(inside.rule){
   const snap=btn('일반 목록으로 저장',()=>freezeRule(inside.rule,displayed),'save');snap.disabled=!items.length;tools.append(snap);
  }else tools.append(btn('목록 편집',()=>editList(inside),'pen'));
 }
 shelfContext();
 $('bar').hidden=false;$('resultKinds').hidden=true;
 if(musicLayout()&&tab===5&&(!inside||inside.hub||inside.curated||inside.discovery)){
  if(inside?.curated)drawCurated(root,top,expanded,q);
  else if(inside?.discovery)browsePage(root,top);
  else musicLanding(root,top);
  restoreRails(storedRails);return
 }
 if(musicLayout()&&tab===0&&!inside&&!$('searchbox').hidden&&!q){
  $('scope').textContent='통합';$('query').placeholder='아티스트, 노래, 앨범 등';$('bar').hidden=true;musicBrowse(root,ordered);if(document.activeElement===$('query'))searchSuggestions();root.scrollTop=top;return
 }
 if(tab===0&&!inside&&!$('searchbox').hidden){drawSearch(root,ordered,items,q,top,expanded);return}
 $('heading').textContent=inside?inside.name:(filtering&&songFilter!=='all'?songFilters[songFilter]+' · ':demo?'데모 · ':'')+items.length+'곡';
 $('multi').hidden=!items.length||tab>=3&&!inside;
 for(const k of ['mix','all','sort'])$(k).hidden=!items.length||tab>=3&&!inside||k==='sort'&&tab>=3&&!inside?.rule;
 if(inside?.detail){
  $('mix').hidden=$('all').hidden=true;
  detailPage(root,items,top,expanded,side,albumOrder);return;
 }
 if(inside?.facet&&facetField[inside.facet]&&inside.key===undefined){drawFacets(root,inside,q,top,expanded);return}
 if(inPlaylist())return mixDetail(root,items,top,expanded);
 if(tab===5&&!inside){homePage(root,top);return}
 if(tab===4&&!inside){explore(root);root.scrollTop=top;return}
 if(!musicLayout()&&tab===0&&demo&&!q&&songFilter==='all'){
  const promo=node('div','promo');promo.append(desc('데모 음악을 듣고 있어요','기기에 저장한 음악으로 시작해 보세요.'),btn(personal.length?'내 음악':'음악 추가',personal.length?()=>switchLibrary(false):addMenu));root.append(promo);
 }
 if(tab===1&&!inside){
  const albums=new Map();for(const t of items){const k=albumKey(t);if(!albums.has(k))albums.set(k,[]);albums.get(k).push(t)}
  $('heading').textContent=albums.size+'개 앨범';root.className='grid';
  const albumRows=Array.from(albums),albumSort=browseOrder?musicOrderFor('albums'):null;
  if(browseOrder){
   $('heading').textContent=albums.size+'장의 앨범';$('bar').hidden=true;
   if(albums.size)root.append(songBrowserHead($('heading').textContent));
   if(!albums.size&&albumFavoriteOnly)action(root,'모든 앨범 보기','filter',()=>{albumFavoriteOnly=false;saveBrowserSettings();renderLibrary()})
  }
  let albumCount=0;
  function drawAlbums(){
   const end=Math.min(Math.max(expanded,albumCount+90),albumRows.length);root.dataset.limit=String(end);
   while(albumCount<end){if(browseOrder)orderedRecord(root,albumRows,albumCount,albumSort);const [,rows]=albumRows[albumCount++];root.append(albumTile(rows[0],rows.length))}
   if(albumCount<albumRows.length)appendPageControl(root,'앨범 더 보기',drawAlbums)
  }
  drawAlbums();
 }else if(tab===3&&!inside){
  if(listBrowser())return listGrid(root,q,top,expanded);
  $('heading').textContent='플레이리스트';action(root,'새 플레이리스트','add',()=>createList(null));
  action(root,'가져오기 · 내보내기','folder',playlistTools);
  if(lists.length)action(root,'목록 복제 · 병합','list',combineLists);
  action(root,'스마트 목록 만들기','sort',()=>rulePanel());
  smartRows(root);
  for(const list of lists){
   const e=node('div','row'),b=btn('',()=>openListPage(list),null,'track'),pic=node('i');
   listPicture(pic,list);b.append(pic);b.holdMenu=()=>listMenu(list);
   b.append(desc(list.name,listItems(list).length+'곡'));e.append(b,iconBtn('more','목록 메뉴',()=>listMenu(list)),iconBtn('pen','이름과 순서 편집',()=>editList(list)),iconBtn('trash','목록 삭제',()=>confirmSheet('이 플레이리스트를 삭제할까요?',()=>{removeList(list)})));root.append(e);
  }
  if(!lists.length&&!rules.length)root.append(node('p','empty','곡 옆의 더 보기에서 원하는 음악을 목록에 담을 수 있습니다.'));
  root.scrollTop=top;return;
 }else{
  if(browseOrder&&items.length)return numberedSongs(root,items,top);
  if(items.length>300){windowRows(root,items,t=>row(t,items),top,true);return}
  const draw=(start)=>{
   const frag=document.createDocumentFragment(),end=Math.min(items.length,Math.max(Number(expanded)||0,start+120));root.dataset.limit=String(end);
   for(let i=start;i<end;i++)frag.append(row(items[i],items));
   if(end<items.length){const more=btn('더 보기  ·  '+end+' / '+items.length,()=>{more.remove();draw(end)},'down','action');frag.append(more)}
   root.append(frag)
  };draw(0);
 }
 if(tab===0&&!items.length&&!q&&!demo&&hiddenSongs.size)action(root,'제외한 곡 복원','undo',hiddenPanel);
 if(!items.length&&filtering&&songFilter!=='all')action(root,'이 조건에 맞는 곡이 없습니다. 전체 보기','undo',()=>{songFilter='all';renderLibrary()});
 else if(!items.length)root.append(node('p','empty',q?'검색 결과가 없습니다.':inside?.feed==='replay'?'선택한 기간에 표시할 곡이 없습니다.':tab===2?'하트를 눌러 좋아하는 곡을 모아 보세요.':'이 목록에 음악을 추가해 주세요.'));
 root.scrollTop=top;
}
const albumKey=t=>JSON.stringify([t.album,t.artist]);
function switchLibrary(demo){if(!store('demo',demo))return;librarySlots.clear();showDemos=demo;closeSheet();goTab(0)}
function markPick(b,on){
 b.classList.toggle('chosen',on);b.setAttribute('aria-pressed',on);
}
function selectTracks(){
 const box=sheet('여러 곡 선택','multi'),chosen=new Set();
 let items=liveMembers([...new Set(displayed.map(t=>t.id))]).map(lookup);
 const bar=group(box),rows=node('div','manyRows');
 const all=btn('전체 선택',()=>{
  const reset=chosen.size===items.length;
  chosen.clear();if(!reset)items.forEach(t=>chosen.add(t.id));draw();update();
 });
 const next=btn('0곡 관리',()=>bulkActions(items.filter(t=>chosen.has(t.id))),'right','accent');
 const update=()=>{all.textContent=chosen.size===items.length?'선택 해제':'전체 선택';next.disabled=!chosen.size;next.lastChild.textContent=chosen.size+'곡 관리'};
 bar.append(all,next);box.append(rows);
 function draw(){
  windowRows(rows,items,t=>{
   const b=btn('',()=>{if(chosen.has(t.id))chosen.delete(t.id);else chosen.add(t.id);markPick(b,chosen.has(t.id));update()},'check','action pick');
   b.append(desc(t.title,t.artist));markPick(b,chosen.has(t.id));return b;
  },rows.scrollTop);
 }
 rows.refreshSelection=()=>{
  items=liveMembers(items.map(t=>t.id)).map(lookup);
  if(!items.length){closeSheet();toast('선택할 곡이 남아 있지 않습니다.');return}
  const available=new Set(items.map(t=>t.id));
  for(const k of chosen)if(!available.has(k))chosen.delete(k);
  draw();update()
 };
 draw();update();
}
function refreshSelection(){
 if(sheetType==='multi')$('content').querySelector('.manyRows')?.refreshSelection?.()
}
function bulkActions(items){
 items=liveMembers(items.map(t=>t.id)).map(lookup);
 if(!items.length){closeSheet();return toast('선택한 곡이 보관함에서 삭제되었습니다.')}
 const ids=items.map(t=>t.id),box=sheet(ids.length+'곡 관리','menu',ids);
 action(box,'별점과 태그 일괄 변경','pen',()=>batchLabels(ids));
 action(box,'곡 정보 일괄 편집','pen',()=>batchInfoPanel(items));
 action(box,'파일명에서 곡 정보 추출','folder',()=>batchInfoPanel(items,true));
 action(box,'표지 일괄 적용','folder',()=>coverPanel(items));
 action(box,'선택한 곡 CSV 내보내기','save',()=>csvPanel(items,true));
 if(libraryEntries(items).some(t=>!isDemo(t)&&inShelf(t)))action(box,'보관함에서 제외 · 복원 가능','left',()=>hideSelection(items));
 for(const on of [true,false])action(box,on?'좋아요에 추가':'좋아요에서 빼기','heart',()=>{
  if(!validateSheetTargets())return;
  const set=new Set(likes);for(const k of liveMembers(ids))changeLiked(set,k,on);
  if(!store('likes',[...set]))return;
  likes.clear();for(const k of set)likes.add(k);paintHeart();renderLibrary(true);closeSheet();toast('좋아요를 수정했습니다.');
 });
 action(box,'대기열 끝에 추가','list',()=>{
  const move=queueInsertion(items.filter(visibleEntry),'append');
  const changed=move&&commitOrder(move.next);closeSheet();
  toast(changed?'재생 가능한 새 곡을 대기열에 담았습니다.':'추가할 수 있는 새 곡이 없습니다.')});
 action(box,'플레이리스트에 추가','add',()=>{
  const root=sheet('플레이리스트에 추가');
  action(root,'새 목록 만들기','add',()=>createList(null,ids));
  for(const l of lists)action(root,l.name,'list',()=>addMembers(l,ids));
 });
 if(tab===3&&inside&&lists.includes(inside))action(box,'이 목록에서 빼기','trash',()=>{
  const list=inside,remove=new Set(ids.map(recordingId));
  confirmSheet(ids.length+'곡을 이 목록에서 뺄까요?',()=>saveList(list,list.name,list.ids.filter(k=>!remove.has(recordingId(k)))));
 });
 const playlist=lists.includes(inside)?inside:null;
 action(box,'선택한 곡 가사 검사','check',()=>lyricAudit(items,playlist));
 const targets=items.filter(t=>!isDemo(t)&&!lyricVersion(t)&&!pref('edit.'+t.id,null));
 const connect=action(box,'가사 파일 일괄 연결 · '+targets.length+'곡','folder',()=>{
  confirmSheet('음원과 같은 이름의 LRC, SRT, VTT, TTML 파일을 길게 눌러 여러 개 선택하세요. 기존 가사나 중복된 이름은 건너뜁니다.',()=>send('linkMany',{ids:targets.map(t=>t.id)}));
 });connect.disabled=!targets.length;
 action(box,'가사 ZIP 내보내기','save',()=>{
  const ids=lyricTargets(items,playlist).map(t=>t.id),edits={};let warnings=0;
  for(const k of ids){
   const edit=pref('edit.'+k,null);
   if(edit){
    const parsed=parseLyrics(edit.raw);
    const report=exportCheck(parsed,edit.delta,lookup(k)?.duration||0,'lrc');
    if(parsed.notes.length||report.details.some(x=>x.kind!=='overlap'))warnings++;
    try{edits[k]=checkLyricSize(parsed.rows.length?exportLyrics(parsed,edit.delta):edit.raw)}catch(e){return toast(e.message)}
   }
  }
  if(JSON.stringify(edits).length+ids.length*36>15500000)return toast('편집본이 너무 큽니다. 곡을 나눠서 선택하세요.');
  const run=()=>{closeSheet();send('lyricsZip',{ids,edits})};
  if(warnings)confirmSheet('편집본 '+warnings+'곡에 싱크 경고가 있습니다. 읽지 못한 줄은 제외되고 음수 시각은 0으로 바뀝니다. 내보낼까요?',run);
  else run();
 });
 box.append(node('p','','가사가 없는 곡은 내보내기에서 제외합니다. 편집한 가사는 보정값을 적용한 LRC로 저장합니다.'));
}
function saveList(list,name,ids,design={}){
 if(!name.trim())return toast('목록 이름을 입력하세요.');
 const current=currentMembers(ids);
 if(ids.length&&!current.length)return toast('목록에 담을 곡이 삭제되었습니다.');
 const updated={...design,name:name.trim(),ids:current};
 if(updated.artId&&!current.includes(updated.artId))delete updated.artId;
 if(list){
  if(!patchList(list,updated))return;
 }else{
  if(!validDesign(updated))return toast('표지를 확인하세요.');
  if(!store('lists',[...lists,updated]))return;
  lists.push(updated);renderLibrary(true);
 }
 closeSheet();toast('목록을 저장했습니다.');
}
function removeList(list){
 const index=lists.indexOf(list);if(index<0)return;
 const next=lists.slice();next.splice(index,1);
 const settings=withoutOrphanPins(prefs,next);
 if(!writeRecords(settings===prefs?{lists:next}:{lists:next,prefs:settings}))return;
 if(settings!==prefs)prefs.pinSequence=settings.pinSequence;
 lists.splice(index,1);
 const back=inside===list&&playlistParent();
 if(searchListReturn?.l===list)searchListReturn=null;
 if(back){restoreShelf(back);return}
 if(inside===list)inside=null;
 renderLibrary();
}
function createList(t,ids=t?[t.id]:[]){
 listComposer(ids);

}
function editList(list){
 let groups=playlistGroups(list.ids),ids=groups.map(playlistRepresentative);const box=sheet('플레이리스트 편집','editList'),n=node('input');
 let reordered=false;
 // Use the latest membership, including temporarily offline entries. Only
 // permanent removals should disappear from an already-open working copy.
 function prune(){
  const live=new Set(list.ids);
  groups=playlistGroups(groups.flat().filter(k=>live.has(k)));
  ids=groups.map(playlistRepresentative)
 }
 n.refreshMembership=()=>{prune();draw()};
 n.value=list.name;n.maxLength=55;n.setAttribute('aria-label','목록 이름');box.append(n);
 const search=node('input');search.type='search';search.placeholder='목록에서 곡 검색';box.append(search);
 const bar=group(box),rows=node('div','manyRows');
 bar.append(btn('취소',closeSheet),btn('변경 저장',()=>{
  prune();saveList(list,n.value,reordered?groups.flat():list.ids)
 },'check','accent'));box.append(rows);
 function draw(){
  const matches=positionMatches(ids,search.value);
  if(!matches.length){rows.onscroll=null;rows.replaceChildren(node('p','',ids.length?'검색 결과가 없습니다.':'빈 목록입니다.'));return}
  windowRows(rows,matches,({k,i})=>{
   const t=lookup(k),r=node('div','row');r.append(desc((i+1)+'. '+(t?.title||'연결 끊김'),t?.artist||''));
   if(!search.value)for(const step of [-1,1]){
    const b=iconBtn(step<0?'up':'down',step<0?'위로':'아래로',()=>{
     reordered=true;groups.splice(i+step,0,groups.splice(i,1)[0]);prune();draw();
     const y=(i+step)*56;rows.scrollTop=clamp(rows.scrollTop,y+56-rows.clientHeight,y);
    });b.disabled=i+step<0||i+step>=ids.length;r.append(b);
   }
   r.append(iconBtn('close','목록에서 빼기',()=>{reordered=true;groups.splice(i,1);prune();draw()}));return r;
  },rows.scrollTop);
 }
 search.oninput=()=>{rows.scrollTop=0;draw()};draw();
}
function toList(t){
 const box=sheet('플레이리스트에 추가','listTarget',[t.id]);action(box,'새 목록 만들기','add',()=>createList(t));
 for(const l of lists)action(box,l.name,'list',()=>addMembers(l,[t.id]));
}
function putQueue(keys){
 rememberQueue();
 queue=keys;linear=keys.slice();shuffled=false;send('queue',{queue:keys});$('shuffle').classList.remove('on');
}
function trackMenu(t){
 const box=sheet('곡 메뉴','nowMenu');box.append(songBadge(t,true));
 action(box,'음원 파일 정보','note',()=>fileDetails(t)).classList.add('fileInfo');
 action(box,'크레딧과 음질','wave',()=>creditsPanel(t));
 action(box,'가사 파일 연결','words',()=>pickLyrics(t));
 action(box,'곡 정보와 표지','pen',()=>trackInfo(t));
 songPinButton(box,t);
 action(box,'아티스트로 이동','note',()=>openDetail(t,'artist'));
 action(box,'앨범으로 이동','list',()=>openDetail(t,'album'));
 action(box,'별점과 태그','heart',()=>labelPanel(t));
 action(box,'곡별 음량 보정 · '+(trims[t.id]||0)+' dB','settings',()=>volumePanel(t));
 if(!isDemo(t))action(box,t.temporary?(t.missing?'읽기 권한 다시 받기':'파일 선택으로 연결 유지'):'음원 파일 다시 연결','locate',()=>reconnect(t));
 if(recordingId(t.id)!==recordingId(id)&&!t.missing){
  for(const [name,end] of [['다음에 재생',false],['대기열에 추가',true]])action(box,name,'list',()=>{
   const changed=moveRecording(t,end);closeSheet();toast(changed?'대기열을 수정했습니다.':'이미 해당 위치에 있습니다.');
  });
 }
 const addTrack=action(box,'플레이리스트에 추가','add',()=>toList(t));
 if(musicLayout()){
  box.querySelector('.songBadge').after(addTrack);
  songTools33(box,t)
 }
 if(tab===3&&inside?.ids?.includes(t.id))action(box,'이 목록에서 빼기','trash',()=>{if(patchList(inside,{ids:inside.ids.filter(k=>!sameRecording(k,t.id))}))closeSheet()});
 const entry=libraryEntry(t);
 if(entry&&!isDemo(entry))action(box,inShelf(entry)?'보관함에서 제외 · 복원 가능':'보관함에 복원','undo',()=>hideSelection([entry],inShelf(entry)));
 if(!isDemo(t)&&t.id!==id)action(box,'앱에서 영구 삭제','trash',()=>confirmSheet('앱에서 이 곡과 연결 가사, 수정본·초안·편집 이력, 연습 설정, 북마크, 별점·태그와 곡별 설정을 영구 삭제하고 모든 목록에서 뺍니다. 원본 음원은 유지됩니다. 이 작업은 되돌릴 수 없습니다.',()=>send('remove',{id:t.id})));
}
function openQueue(){queueSheet()}
function addMenu(){
 const box=sheet('음악 추가');
 action(box,'음악 폴더 열기','folder',()=>{closeSheet();send('folder')});
 action(box,'음원 파일 선택 · 여러 곡 가능','note',()=>{closeSheet();send('audio')});
 if(song)action(box,'현재 곡에 가사 연결','words',()=>pickLyrics(song));
 box.append(node('p','','폴더를 열면 하위 폴더의 음악과 음원 이름이 같은 LRC, SRT, VTT, TTML 파일을 찾습니다. 파일을 여러 개 선택한 경우에는 가사를 따로 연결하세요.'));
}
let auditSerial=0,audit=null;
function lyricAudit(items,playlist=null){
 const queue=lyricTargets(items.filter(t=>!isDemo(t)),playlist);
 if(!queue.length)return toast('검사할 로컬 음원을 추가해 주세요.');
 const box=sheet('가사 일괄 검사','lyricAudit');
 const status=node('p'),rows=node('div');
 box.append(status,rows);
 audit={queue,token:++auditSerial,status,rows,pos:0,good:0,missing:0,pairs:0};
 nextAudit()
}
function nextAudit(){
 if(!audit||sheetType!=='lyricAudit'){audit=null;return}
 const a=audit,track=a.queue[a.pos];
 a.status.textContent=a.pos+' / '+a.queue.length+'곡 검사 · 정상 '+a.good+' · 확인 필요 '+(a.pos-a.good-a.missing)+' · 가사 없음 '+a.missing+' · 병기 '+a.pairs+'줄';
 if(!track){audit=null;return}
 const edit=pref('edit.'+track.id,null);
 if(edit||!track.lyrics)setTimeout(()=>auditResult({id:track.id,token:a.token,text:edit?.raw||'',delta:edit?.delta||0}),0);
 else send('lyricAudit',{id:track.id,token:a.token})
}
function auditResult(result){
 const a=audit;
 if(!a||result.token!==a.token||sheetType!=='lyricAudit')return;
 const t=a.queue[a.pos];if(t?.id!==result.id)return;
 const d=parseLyrics(result.text||''),check=diagnose(d,result.delta||0,t.duration,{reading:prefs.readingIds?.includes(t.id)});
 let message;
 if(result.failed)message='읽기 실패';
 else if(!d.raw.trim()){message='가사 없음';a.missing++}
 else if(!d.rows.length)message='시각 없음 · 원문 확인';
 else if(check.messages.length)message='확인 '+check.messages.length+'건 · '+check.messages[0].slice(0,45);
 else {a.good++;message='정상 · '+d.rows.length+'줄'+(d.groups?' · 병기 '+d.groups+'줄':'')}
 a.pairs+=d.groups;
 if(a.pos<150||(result.failed||check.messages.length||d.raw.trim()&&!d.rows.length)&&a.rows.childElementCount<400){
  action(a.rows,t.title+' · '+message,check.messages.length?'search':d.rows.length?'check':'words',()=>trackMenuForAudit(t))
 }
 a.pos++;
 if(a.pos===a.queue.length&&a.rows.childElementCount<a.pos)a.rows.append(node('p','','곡별 표시는 일부만 제공됩니다. 여러 곡 선택으로 범위를 좁힐 수 있습니다.'));
 nextAudit()
}
function trackMenuForAudit(t){
 const box=sheet(t.title);
 if(t.id===id)action(box,'싱크 편집','pen',openEditor);
 action(box,'가사 파일 연결','words',()=>pickLyrics(t));
 action(box,'비슷한 파일명 찾기','search',()=>send('lyricCandidate',{id:t.id}));
}

let releaseState={current:'4.3.21',busy:'',daily:true,wifi:true};
const updater=(action,value)=>send('updates',{action,value});
function updateBanner(data){
 releaseState=data;
 const b=$('updateBanner');
 b.hidden=!data.version||data.hidden;
 if(!b.hidden){
  $('updateName').textContent='새 버전 '+data.version;
  $('updateDetail').textContent=updateSummary(data,playing);
 }
 if(sheetType==='updates')updatePanel(true);
}
function updatePanel(refresh=false){
 const u=releaseState;
 let box;
 if(!refresh){
  box=sheet('앱 업데이트','updates');updater('status');
 }else{box=$('content')}
 const mb=n=>(n/1048576).toFixed(1)+' MB';
 const active=!!u.busy;
 const progressText=()=>mb(u.bytes)+' / '+mb(u.size)+'  ·  '+(u.ready?'검증 완료':Math.floor(100*u.bytes/u.size)+'%');
 if(refresh&&u.busy==='download'&&box.querySelector('[data-update=cancel]')){
  const bar=box.querySelector('progress');
  if(bar&&bar.max===u.size){
   bar.value=u.bytes;bar.nextElementSibling.textContent=progressText();
   return;
  }
 }
 const top=box.scrollTop;
 const previous=document.activeElement?.dataset?.update;
 const card=node('div','releaseCard');
 const phase={check:'새 버전 확인 중…',daily:'새 버전 확인 중…',download:u.autoTransfer?'자동 다운로드 중':'다운로드 중',verify:'파일과 서명 검증 중…',apply:'설치 요청 중…',install:'설치 확인 중…'};
 const title=u.version?'새 버전 '+u.version:u.last?'공개 버전 '+(u.latest||u.current):'Android 업데이트';
 card.append(node('strong','',phase[u.busy]||title),node('small','','설치된 버전 '+u.current+'  ·  정식 채널'));
 if(u.updatedAt>0)card.append(node('small','','현재 버전 업데이트  '+new Date(u.updatedAt).toLocaleString('ko-KR')));
 if(u.version){
  const bar=node('progress');bar.max=u.size;bar.value=u.bytes;bar.setAttribute('aria-label','업데이트 다운로드');
  card.append(bar,node('small','',progressText()));
 }
 if(!active){
  const message=u.notice||(!u.version&&u.last?'새로 설치할 정식 버전이 없습니다.':'');
  if(message)card.append(node('p','',message));
 }
 if(!active&&u.version&&!u.ready&&u.autoFetch){
  if(u.held)card.append(node('p','','이 버전의 자동 다운로드를 멈췄습니다. 직접 다운로드하거나 이어받을 수 있습니다.'));
  else if(u.waitWifi)card.append(node('p','','Wi-Fi 연결 대기 중입니다. 연결되면 자동으로 다시 시도합니다.'));
 }
 const wait=updateWait(u,playing);
 if(wait)card.append(node('p','',wait));
 if(u.failure&&u.version)card.append(node('small','','최근 설치 안내 · '+u.failure));
 if(u.last)card.append(node('small','','마지막 확인  '+new Date(u.last).toLocaleString('ko-KR')));
 const g=group(card);
 function control(name,key,fn,disabled=false){
  const b=btn(name,fn);b.dataset.update=key;b.disabled=disabled;g.append(b);return b
 }
 control('지금 확인','check',()=>updater('check'),active);
 if(u.busy==='download')control('일시 정지','cancel',()=>updater('cancel'));
 else if(u.version){
  const key=u.ready?'install':'download';
  const primary=control(u.ready?'지금 설치':u.bytes?'이어받기':'다운로드',key,()=>updater(key),active);
  primary.classList.add('primary');
 }
 box.replaceChildren(card);
 if(u.bytes>0)action(box,'받은 파일 삭제','trash',()=>updater('clear')).disabled=active;
 box.append(node('h3','','업데이트 설정'));
 function toggleRow(label,key){
  const b=action(box,label+'  ·  '+(u[key]?'켬':'끔'),u[key]?'check':'settings',()=>updater(key,!u[key]));
  b.dataset.update=key;b.disabled=active;b.setAttribute('aria-pressed',!!u[key]);
 }
 toggleRow('하루 한 번 자동 확인','daily');
 toggleRow('새 버전 자동 다운로드','autoFetch');
 toggleRow('Wi-Fi에서만 다운로드','wifi');
 if(u.supported)toggleRow('앱 종료 후 자동 설치','auto');
 box.append(node('p','',u.autoFetch
  ?(u.daily?'하루 한 번 또는 직접 확인할 때':'직접 확인할 때')+' 새 버전이 있으면 자동으로 받습니다. '+(u.wifi?'Wi-Fi에 연결된 동안만 받습니다.':'모바일 데이터 요금이 발생할 수 있습니다.')
  :'자동 다운로드를 켜면 바로 새 버전을 확인하고 설치 파일을 받습니다. 음악, 가사, 보관함은 GitHub에 전송하지 않습니다.'));
 if(u.supported)box.append(node('p','',u.auto?'앱을 나가고 재생이 멈춘 상태가 5초간 유지되면 검증이 끝난 파일의 설치를 시도합니다. 기기에 따라 지연되거나 승인이 필요할 수 있습니다.':'자동 설치는 기본으로 꺼져 있습니다. Android에서 ‘이 출처 허용’을 요청할 수 있습니다.'));
 action(box,'GitHub 릴리스 보기','right',()=>updater('page')).disabled=active;
 box.scrollTop=top;
 if(previous)Array.from(box.querySelectorAll('[data-update]')).find(b=>b.dataset.update===previous)?.focus({preventScroll:true});
}

function saveSettings(changes){
 if(!store('prefs',{...prefs,...changes}))return false;
 Object.assign(prefs,changes);return true
}
function settings(){
 const box=sheet('설정','settingsPage');
 action(box,musicLayout()?'편집 중심 화면으로 전환':'감상 중심 화면으로 전환','columns',changeShell);
 action(box,'앱 업데이트  ·  '+(releaseState.version?'새 버전 '+releaseState.version:releaseState.current),'down',()=>updatePanel());
 const enabled=prefs.pauseUnplug!==false;
 action(box,'이어폰 분리 시 일시 정지  ·  '+(enabled?'켬':'끔'),enabled?'check':'settings',()=>{
  if(!saveSettings({pauseUnplug:!enabled}))return;
  send('unplug',{enabled:!enabled});settings();
 });
 action(box,'재생 제스처','right',gestures);
 action(box,'사운드 설정','settings',soundPanel);
 action(box,'테마와 모션','settings',displayPanel);
 action(box,'화면과 가사','words',themePanel);
 action(box,'내 음악 차트','list',()=>{chartPanel();send('statistics')});
 action(box,'홈과 탭 편집','home',tabEditor);
 action(box,'보관함 분류 편집','settings',categoryEditor);
 action(box,'고정 항목 편집','pin',pinEditor);
 action(box,'날짜별 감상 기록','clock',dayPanel);
 action(box,'움직임과 터치','settings',motionPanel);
 action(box,'재생목록 가져오기 · 내보내기','list',playlistTools);
 action(box,'보관함 정리 · 정보와 표지','list',organizer);
 action(box,'보관함 관리 · 중복 검사','folder',libraryTools);
 action(box,'편집 초안 · '+draftList().length+'개','pen',draftPanel);
 action(box,'가사 일괄 검사','check',()=>lyricAudit(tracks));
 action(box,'출력 기기 싱크','clock',syncDevice);
 action(box,'백업 및 복구','save',backups);
 action(box,'오류 진단 기록','list',()=>send('health'));
 for(const [key,name] of [['screen','재생 화면 켜 두기']]){
  action(box,name+'  ·  '+(prefs[key]?'켬':'끔'),prefs[key]?'check':'settings',()=>{prefs[key]=!prefs[key];applyPrefs();settings()});
 }
 box.append(node('h3','','가사 크기'));const sizes=group(box);
 for(const n of [20,24,28,32])sizes.append(btn(n+'',()=>{prefs.fontsize=n;applyPrefs();settings()},null,n===prefs.fontsize?'on':''));
 if(tracks.some(t=>!isDemo(t)))action(box,showDemos?'내 보관함 열기':'데모 보관함 열기','note',()=>switchLibrary(!showDemos));
 action(box,'음악 추가','add',addMenu);
 action(box,'재생 종료 및 알림 닫기','close',()=>{send('stop');closeSheet()});
 box.append(node('p','','SyncNote Music  ·  Android 4.3.21\n기기에서 선택한 파일을 재생합니다. 앱을 삭제하면 앱 안의 편집본과 목록이 사라지므로 필요한 가사는 LRC로 저장하세요.'));
}
function applyPrefs(){
 store('prefs',prefs);
 document.body.classList.toggle('musicUI',musicLayout());
 $('library').dataset.density=prefs.density||'auto';
 backdrop.configure(prefs);syncMotion();
 applySongStyle();
 paintAppearance();document.documentElement.style.setProperty('--font',prefs.fontsize+'px');
 document.body.dataset.theme=prefs.theme||'coral';panes();
}
// Only called after Android has committed the removal. Safe to repeat after restart.
const pendingRemovals=new Map();
function completeRemoval(key,token,related=[],replay=false){
 if(!backupReady){pendingRemovals.set(key,{token,related});return}
 // A queued receipt can predate the catalog write, or the song may have
 // been registered again. Do not clear live entries on recovery.
 const retained=replay&&lookup(key);
 if(retained||forgetRegistration(key,related)){
  pendingRemovals.delete(key);
  if(token)send('registrationCleaned',{id:key,token})
 }else if(token)pendingRemovals.set(key,{token,related})
}
function forgetRegistration(key,related=[]){
 deletedRegistrations.add(key);
 validateSheetTargets();refreshSelection();
 if(sheetType==='newList'||sheetType==='addLocalSongs')$('content').querySelector('input')?.refreshMembership?.(key);
 let remove;
 try{remove=registrationKeys(key)}catch{toast('초안 확인에 실패했습니다. 삭제 정리를 다시 시도합니다.');return false}
 const without=keys=>keys.filter(k=>k!==key);
 // Build a candidate snapshot; no live objects change until it commits.
 const changes={},maps={marks,labels,trims,lyricStyles};
 for(const [name,records] of Object.entries(maps)){
  if(!Object.prototype.hasOwnProperty.call(records,key))continue;
  changes[name]={...records};delete changes[name][key]
 }
 if(likes.has(key))changes.likes=without([...likes]);
 if(lists.some(l=>l.ids.includes(key)||l.artId===key)){
  changes.lists=lists.map(l=>{
   const next={...l,ids:without(l.ids)};
   if(next.artId===key)delete next.artId;
   return next
  })
 }
 if(prefs.readingIds?.includes(key)||prefs.pins?.some(p=>p.ref===key)||prefs.pinSequence?.some(k=>k.endsWith(':'+key))){
  changes.prefs={...prefs};
  if(prefs.readingIds)changes.prefs.readingIds=without(prefs.readingIds);
  releasePins(key,related,changes.prefs)
 }
 readLibraryView();
 if(hiddenSongs.has(key)||libraryView.orders.some(r=>r.ids.includes(key))){
  const orders=libraryView.orders.map(r=>({...r,ids:without(r.ids)})).filter(r=>r.ids.length);
  changes.libraryView={...libraryView,hidden:without(libraryView.hidden),orders}
 }
 let saved=writeRecords(changes,remove);
 if(saved){
  for(const k of remove)if(!releaseDraft(k))saved=false;
  for(const [name,map] of Object.entries(maps))if(changes[name])delete map[key];
  if(changes.trims)send('trims',{values:trims});
  if(changes.likes)likes.delete(key);
  if(changes.lists){
   changes.lists.forEach((next,i)=>{lists[i].ids=next.ids;if(lists[i].artId===key)delete lists[i].artId});
   if(sheetType==='editList')$('content').querySelector('input')?.refreshMembership?.()
  }
  if(changes.prefs)Object.assign(prefs,changes.prefs);
  readLibraryView()
 }
 queue=without(queue);linear=without(linear);recentPlays=without(recentPlays);
 if(playingKey===key)playingKey='';
 for(const entry of queueHistory){entry.queue=without(entry.queue);entry.linear=without(entry.linear)}
 shelfCache=null;refreshCatalogSheet();
 if(!saved)toast('일부 설정을 정리하지 못했습니다. 저장 공간을 확보한 후 앱을 다시 열어 주세요.');
 return saved
}
function registrationKeys(track){
 const keys=new Set([...recordKeys(),...transientDrafts.keys()]);
 // Receipts run before offerDrafts on restart. Include disk-only drafts in
 // the deletion transaction so even a crash before unlink leaves a tombstone.
 const include=k=>{if(typeof k==='string'&&dataKey.test(k)&&/^(draft|tap|words|line)\./.test(k))keys.add(k)};
 for(const k of JSON.parse(Android.draftKeys?.()||'[]'))include(k);
 const legacy=Android.lastDraft?.();
 if(legacy)try{include(JSON.parse(legacy).key)}catch{}
 return [...keys].filter(k=>/^(line|words|tap|draft|edit|practice|sets|review)\./.test(k)&&k.split('.')[1]===track)
}
function clearDrafts(track){
 const remove=registrationKeys(track).filter(k=>/^(line|words|tap|draft|edit)\./.test(k));
 if(!writeRecords({},remove))return false;
 for(const k of remove)releaseDraft(k);
 return true
}
function detachLyrics(track){
 // Only the unnumbered raw draft auto-opens. Keep every older session
 // independently addressable, even when linking a file for a different song.
 const key='draft.'+track,raw=readDraft(key);
 if(typeof raw!=='string')return forget('edit.'+track);
 const archive=newDraftKey('draft',track),changes={[archive]:raw};
 const version=sourceVersion(key);
 for(const k of registrationKeys(track)){
  if(!k.startsWith('tap.'))continue;
  const tap=readDraft(k);
  if(tap?.source===key&&tap.raw===raw&&version!==null&&tap.version===version){
   // One database transaction gives the archived text and timing the same stamp.
   changes[k]={...tap,source:archive,version:Android.draftRevision?generation+1:0}
  }
 }
 if(!writeRecords(changes,['edit.'+track,key]))return false;
 for(const k of Object.keys(changes))if(k!==archive)releaseDraft(k);
 releaseDraft(key);
 return true;
}
function pickLyrics(t){
 const run=()=>{closeSheet();send('sub',{id:t.id})};
 if(link(t))confirmSheet('새 파일을 선택하면 앱에 저장한 이 곡의 가사와 보정값을 교체합니다. 편집 초안은 설정의 초안 목록에 보관합니다. 필요한 편집본은 먼저 내보내세요.',run);else run();
}
function renderLines(){
 const root=$('lines');stopCascade();root.replaceChildren();depthNodes=[];cueRow=null;cuePlan=null;
 const reading=twoLineReading();
 $('translate').setAttribute('aria-pressed',!!(layerPrefs().mask&6)&&doc.rows.some(r=>r.text.includes('||')));
 root.classList.toggle('emptyLyrics',!doc.rows.length);
 backdrop.lyrics(!!doc.rows.length);
 if(!doc.rows.length){
  root.append(btn('가사 파일 연결',()=>pickLyrics(song),'add'),btn('가사 직접 입력',rawEditor,'pen'));return;
 }
 const frag=document.createDocumentFragment();
 doc.rows.forEach((r,i)=>{
  const b=btn('',()=>{
   if(i===hiddenLine){revealed=!revealed;renderLines();paint(true);return}
   stopBrowsing();
   seek(playbackTime(r.start+doc.adjust+delta),b)
  });b.dataset.index=i;
  if(i===hiddenLine&&!revealed){b.classList.add('cloze');b.textContent='•••  눌러서 확인';frag.append(b);return}
  const part=partOf(r.text);if(part)b.dataset.voice=part;
  const [primary,...others]=visibleLayers(r,reading);b.dataset.layer=primary.layer;
  function line(container,value){
   if(doc.sub){container.textContent=value.trim()||'♪';return}
   const tokens=Array.from(value.matchAll(wordPattern)).filter(m=>isFinite(parseTime(m[1])));
   if(!tokens.length){container.textContent=plain(value).trim()||'♪';return}
   container.classList.add('timed');container.append(showTimes(value.slice(0,tokens[0].index)));
   tokens.forEach((m,n)=>{const chunk=node('span','',showTimes(value.slice(m.index+m[0].length,tokens[n+1]?.index)));chunk.dataset.start=parseTime(m[1]);container.append(chunk)});
  }
  line(b,primary.value);
  for(const {value,layer} of others){
   const sub=node('small');sub.dataset.layer=layer;line(sub,value);b.append(sub);
  }
  frag.append(b);
 });root.append(frag);active=-2;
}
// A file refresh can arrive while a sheet is open. Preserve drafts, rebuild
// read-only views and never reuse a stale row number for a practice action.
function reselectionPanel(loop){
 const box=sheet('가사 변경 확인','lyricsChanged');
 box.dataset.selection=loop?'loop':'mask';
 box.append(node('p','',doc.rows.length?'선택한 줄을 구분할 수 없습니다. 새 가사에서 다시 선택하세요.':'선택할 시간 가사가 없습니다.'));
 if(doc.rows.length)action(box,'다시 선택','list',()=>loop?lineLoop():maskLine());
 action(box,'싱크 편집','pen',openEditor)
}
function refreshLyricSheet(previous){
 if(sheetType==='lyricsChanged')return reselectionPanel($('content').dataset.selection==='loop');
 if(sheetType==='edit')return openEditor();
 if(sheetType==='syncReport')return syncReport();
 if(sheetType==='review'&&reviewState){
  const {showIssues,note}=reviewState,top=$('content').scrollTop;
  reviewPanel(showIssues,note.value);$('content').scrollTop=top;return
 }
 if(sheetType==='studio')return studioPanel();
 if(sheetType==='lyricLoop'||sheetType==='mask'){
  const loop=sheetType==='lyricLoop';
  const remap=s=>lyricAnchor(+s.value,previous)();
  const [first,last=first]=[...$('content').querySelectorAll('select')].map(remap);
  if(first>=0&&last>=first){
   if(loop)lineLoop(first,last);else maskLine(first);
   return toast('새 가사에 맞춰 선택한 줄을 갱신했습니다.')
  }
  return reselectionPanel(loop)
 }
}
function loadLyrics(text,offset,parsed){
 hiddenLine=-1;revealed=false;
 doc=parsed??parseLyrics(text);delta=offset||0;loaded=true;active=-2;renderLines();paint(true);resetControls();
}
// Compare the input that the user actually saw, never just a row index.
function sourceDiagnostics(parsed){
 return parsed.ttml?JSON.stringify(parsed.notes):''
}
function lyricSession(raw=doc.raw,offset=delta){return {owner:id,raw,offset,diagnostics:sourceDiagnostics(doc)}}
function sameLyrics(session){
 return session.owner===id&&session.raw===doc.raw&&session.offset===delta&&session.diagnostics===sourceDiagnostics(doc)
}
function checkLyricSession(session){
 if(sameLyrics(session))return true;
 const message='가사 또는 보정값이 바뀌어 적용하지 않았습니다. 최신 가사를 열고 편집 초안을 확인하세요.';
 if(sheetType){
  const box=$('content');
  const note=box.querySelector('.sessionWarning')||node('p','rawWarning sessionWarning');
  note.textContent=message;box.prepend(note);note.scrollIntoView({block:'nearest'})
 }
 toast(message);return false
}
function commitEdit(raw,offset,policy){
 if(policy?.session&&!checkLyricSession(policy.session))return false;
 let parsed;
 try{parsed=validateLyricEdit(doc,delta,raw,offset,lengthMs,policy)}
 catch(e){toast('저장하지 않았습니다. '+e.message);return false}
 const consumed=policy?.consume||[];
 if(!writeRecords({['edit.'+id]:{raw,delta:offset}},consumed)){
  toast('저장 공간이 부족해 적용하지 못했습니다. 입력한 내용을 보관해 주세요.');return false;
 }
 for(const key of consumed)releaseDraft(key);
 if(loaded&&(raw!==doc.raw||offset!==delta))send('remember',{id,raw:doc.raw,delta});
 loadLyrics(raw,offset,parsed);song.lyrics=true;renderLibrary(true);return true
}
function saveUndo(){undo.push({raw:doc.raw,delta});if(undo.length>24)undo.shift()}
function restoreEdit(){
 if(!undo.length)return;const r=undo[undo.length-1];if(commitEdit(r.raw,r.delta,{restore:true})){undo.pop();openEditor()}
}
function setEdit(raw,offset,policy){
 const old={raw:doc.raw,delta};
 if(!commitEdit(raw,offset,policy))return false;
 undo.push(old);if(undo.length>24)undo.shift();return true;
}
function signed(t){return (t>0?'+':'')+t+' ms'}
function nudge(ms,session=lyricSession()){
 if(!checkLyricSession(session))return;
 pulse(true);
 if(!doc.rows.length)return;
 if(Math.abs(delta+ms)>3600000)return toast('1시간 이내로 조정해 주세요.');
 if(setEdit(doc.raw,delta+ms))openEditor()
}
function paint(force=false,tapped=null){
 if(mode==='queue'||sheetType==='queue')paintQueueTime();
 if(!id)return;
 if(!seeking){const pct=lengthMs?clamp(time/lengthMs,0,1):0;const e=short(time),d=remainingLabel(time);
  const seekBar=$('seek'),nextValue=String(Math.round(pct*10000));
  const light=lyricBudgetLimited()&&mode==='lyric'&&!$('player').hidden;
  if(force||!light||$('elapsed').textContent!==e||!playing){
   if(seekBar.value!==nextValue)seekBar.value=nextValue;
   if(seekBar.getAttribute('aria-valuetext')!==e)seekBar.setAttribute('aria-valuetext',e);
   seekBar.style.setProperty('--pct',pct*100+'%');$('miniProgress').style.width=pct*100+'%';
  }
  if($('elapsed').textContent!==e)$('elapsed').textContent=e;if($('duration').textContent!==d)$('duration').textContent=d}
 const now=sourceTime(displayTime(time));
 const simultaneous=paintsAt(doc,now),i=simultaneous.pop()??-1;
 const current=doc.rows[i],root=$('lines');
 const label=i===hiddenLine&&i>=0&&!revealed?'•••':current?lineText(current.text):'';
 if(force||active!==i||extraPlaying.join()!==simultaneous.join()){
  for(const n of [...extraPlaying,active]){
   const old=root.children[n];if(!old)continue;
   old.classList.remove('active');
   for(const tag of old.querySelectorAll('.sung,.singing'))tag.classList.remove('sung','singing');
  }
  extraPlaying=simultaneous;
  active=i;
  $('caption').textContent=!loaded?'가사를 읽고 있습니다…':!doc.rows.length?'가사를 연결해 보세요':label||'♪';
  const miniText=musicLayout()?song.artist:label||song.artist;
  if($('miniLine').textContent!==miniText)$('miniLine').textContent=miniText;
  if($('sample'))$('sample').textContent=$('caption').textContent;
  root.classList.toggle('intro',i<0&&doc.rows.length>0&&now<doc.rows[0].start);
  let line=root.children[i];line?.classList.add('active');
  if(!hold&&root.classList.contains('intro'))root.scrollTop=0;
  for(const n of extraPlaying)root.children[n]?.classList.add('active');
  if(extraPlaying.length)line=root.children[extraPlaying[0]]||line;
  lyricsDepth(i);
  if(sheetType==='edit')markLine();
  if(!hold&&line&&mode==='lyric'&&(view==='player'||splitView())){
   alignLyrics(tapped||line,force&&!tapped,!!tapped);
  }
 }
 requestLyricBoundary(now);
 showInterlude(now);
 if(active>=0&&mode==='lyric'&&!$('player').hidden&&!document.hidden)fillWords(now);else cancelAnimationFrame(fillFrame);
 if(sheetType==='review')paintReview();
 if(sheetType==='wave'&&waveView){
  waveView.paint();if($('wavePlay'))$('wavePlay').textContent=playing?'정지':'재생'
 }
 if(sheetType==='edit'&&$('editorTime'))$('editorTime').textContent=clock(captureLyricTime(),true);
 if(hold&&!lyricsTouched&&Date.now()>hold)followLyrics()
}
function markLine(){
 const root=$('editRows');if(!root)return;
 root.querySelector('.active')?.classList.remove('active');
 root.children[active]?.classList.add('active');
}
function rawEditor(sourceIndex,key='draft.'+id){
 const session=lyricSession(),raw=doc.raw,box=sheet('가사 원문 편집','raw'),field=node('textarea');
 const draft=readDraft(key);field.value=typeof draft==='string'?draft:raw;
 let reviewed=null;
 field.oninput=()=>saveDraft(key,field.value);
 if(typeof draft==='string'&&draft!==raw)action(box,'임시 원문 삭제 · 이전 가사로 복귀','undo',()=>{forget(key);rawEditor()});
 field.placeholder='[00:01.00]첫 번째 가사\n[00:05.00]두 번째 가사';field.setAttribute('aria-label','가사 원문');field.spellcheck=false;
 box.append(field,node('p','','시간 태그 없이 한 줄씩 입력한 경우 아래의 시간 찍기를 이용하세요. 보정값은 유지됩니다.'));
 if(Number.isInteger(sourceIndex)&&sourceIndex>=0){
  if(field.value!==raw)toast('원문 초안이 있어 오류 위치를 자동 선택하지 않았습니다.');
  else{
   const chunks=raw.split(doc.sub?/(\n[ \t]*\n+)/:/(\n)/),index=doc.sub?sourceIndex:sourceIndex*2;
   if(chunks[index]){
    const pos=chunks.slice(0,index).join('').length;
    requestAnimationFrame(()=>{
     if(!field.isConnected||field.value!==raw)return;
     field.focus();field.setSelectionRange(pos,pos+chunks[index].length);
     field.scrollTop=Math.max(0,(raw.slice(0,pos).split('\n').length-2)*(parseFloat(getComputedStyle(field).lineHeight)||22))
    })
   }
  }
 }
 action(box,'시간 태그 복구','clock',()=>{
  const fixed=repairLrc(field.value);
  if(!fixed.count)return toast('자동으로 고칠 수 있는 시간 태그가 없습니다.');
  field.value=fixed.raw;saveDraft(key,field.value);toast(fixed.count+'개 복구 · 확인 후 적용하세요.')
 });
 action(box,'적용 전 비교','list',()=>{comparison({raw:doc.raw,delta},{raw:field.value,delta},()=>rawEditor(undefined,key))});
 const g=group(box);
 g.append(btn('시간 찍기',()=>{
  // Older raw drafts carry no reliable origin. Require a diff before replacing
  // a different live edit, even when this is the first stamp.
  const origin=typeof draft==='string'&&draft!==raw?lyricSession(draft,session.offset):session;
  tapEditor(field.value,key,null,origin)
 }),btn('적용',()=>{
  if(!checkLyricSession(session))return;
  if(!parseLyrics(field.value).rows.length)return toast('시간을 입력하거나 시간 찍기를 이용하세요.');
  const next=field.value;
  const apply=()=>{if(setEdit(next,delta,{session,raw:true,consume:[key]}))openEditor()};
  if(typeof draft==='string'&&draft!==raw&&next!==raw&&reviewed!==next){
   reviewed=next;
   const warning=box.querySelector('.rawWarning')||node('p','rawWarning');
   warning.textContent='현재 가사와 다른 초안입니다. 적용 전 비교로 확인하거나 적용을 한 번 더 눌러 현재 가사를 바꾸세요.';
   g.before(warning);warning.scrollIntoView({block:'nearest'});return
  }
  apply()
 },'check','accent'));
}
let pendingStamp=null,stampSequence=0;
function sourceVersion(key){
 if(!key)return null;
 if(transientDrafts.has(key))return emergencyVersions.get(key)??null;
 return Android.draftRevision?.(key)??0
}
function tapEditor(raw,draftKey='draft.'+id,requested=null,origin=lyricSession()){
 pendingStamp=null;
 const parsed=parseLyrics(raw),lines=timingLines(parsed);
 if(!lines.length)return toast('먼저 가사를 입력하세요.');
 // Keep the original key readable across upgrades. Each different source
 // with actual progress gets its own checkpoint, including in backups.
 const base='tap.'+id,keys=draftList().filter(k=>k===base||k.startsWith(base+'.'));
 let key,stamps=[],version=sourceVersion(draftKey),autoSource=false;
 // Omit the duplicate text for the common case of timing existing lyrics.
 let editBase=origin.raw,editOffset=origin.offset;
 for(const k of keys){
  if(requested&&requested!==k)continue;
  const d=readDraft(k);
  if(d?.raw!==raw)continue;
  if(!requested&&d.source!==undefined&&(d.source!==draftKey||d.version!==version))continue;
  const count=d.count??(parsed.rows.length||lines.length);
  if(count===lines.length)stamps=d.stamps.slice();
  else{
   if(parsed.sub)continue;
   const old=tapSources(parsed,true);
   if(count!==old.length)continue;
   stamps=d.stamps.filter((_,i)=>old[i]?.body);
  }
  key=k;
  // Untagged legacy sessions have no provable source. Keep their raw draft.
  draftKey=d.source??null;version=d.version??null;autoSource=d.autoSource===true;
  editBase=d.editBase??raw;editOffset=d.editOffset??0;break;
 }
 if(!key){
  const occupied=new Set(keys);
  key=base;for(let n=1;occupied.has(key);n++)key=base+'.'+n;
 }
 const box=sheet('가사 시간 찍기','tap');
 const count=node('p'),line=node('h2'),context=node('p');
 const draw=(changed=false)=>{
  if(changed){
   // An unchanged linked lyric has no raw draft. Give it an identity on
   // the first stamp only, never when simply opening or viewing a session.
   if(stamps.length&&draftKey&&readDraft(draftKey)==null&&version===sourceVersion(draftKey)&&raw===doc.raw){
    saveDraft(draftKey,raw);version=sourceVersion(draftKey);autoSource=true
   }
   if(!stamps.length){
    const drop=[key];
    if(autoSource&&draftKey&&version!=null&&readDraft(draftKey)===raw&&version===sourceVersion(draftKey)&&
       !draftList().some(k=>k!==key&&k.startsWith('tap.')&&readDraft(k)?.source===draftKey))drop.push(draftKey);
    if(!writeRecords({},drop))return false;
    drop.forEach(releaseDraft);
    if(drop.length===2){version=sourceVersion(draftKey);autoSource=false}
   }else saveDraft(key,{raw,stamps:stamps.slice(),count:lines.length,source:draftKey,version,autoSource,editOffset,...(editBase===raw?{}:{editBase})})
  }
  count.textContent=stamps.length+' / '+lines.length;
  line.textContent=lines[stamps.length]??'모든 줄을 찍었습니다.';
  context.textContent=lines[stamps.length+1]||''
 };
 box.append(count,line,context);
 const controls=group(box);
 controls.append(btn('재생 / 정지',toggle),btn('5초 뒤로',()=>seek(time-5000)));
 const g=group(box);
 g.append(btn('되돌리기',()=>{pendingStamp=null;if(stamps.length){const last=stamps.pop();if(draw(true)===false)stamps.push(last)}}),btn('현재 시간 찍기',()=>{
  if(stamps.length===lines.length||pendingStamp)return;
  const token=++stampSequence;
  pendingStamp={token,id,accept(ms){
   if(stamps.length&&stamps[stamps.length-1]>=ms)return toast('앞줄보다 늦은 시각을 선택하세요.');
   stamps.push(ms);draw(true)
  }};
  send('stamp',{id,token});
 },'clock','accent'));
 action(box,'모두 찍고 편집본에 적용','check',()=>{
  if(stamps.length!==lines.length)return toast('남은 가사의 시간을 찍어 주세요.');
  let changed;
  try{changed=applyTaps(parsed,lines,stamps)}catch(e){return toast(e.message)}
  const session=lyricSession(),before={raw:doc.raw,delta};
  const apply=()=>{
   if(!checkLyricSession(session))return;
   const latest=draftKey?readDraft(draftKey):null;
   const exact=latest===raw&&version!==null&&version===sourceVersion(draftKey);
   if(setEdit(changed,0,{session,taps:lines.length,consume:exact?[key,draftKey]:[key]})){
    openEditor();
    if(latest!=null&&!exact)toast('별도로 작성한 원문 초안은 그대로 보관했습니다.');
   }
  };
  if(!sameLyrics(lyricSession(editBase,editOffset))){
   comparison(before,{raw:changed,delta:0},()=>tapEditor(raw,draftKey,key),apply);
   $('content').prepend(node('p','rawWarning','현재 가사 또는 보정값이 초안의 기준과 다릅니다. 변경 적용을 누르면 현재 가사를 시간 초안으로 교체합니다.'));
   return
  }
  apply()
 });draw()
}
function editLine(i,requested){
 if(!doc.rows[i])return toast('가사 줄을 다시 선택하세요.');
 const row=doc.rows[i],box=sheet((i+1)+'번째 줄','line'),field=node('textarea'),stamp=node('input');
 const session=lyricSession(),{key,draft,save}=rowSession('line',i,requested);
 const shortcuts=group(box);
 const launch=fn=>()=>{if(checkLyricSession(session))fn(i)};
 shortcuts.append(btn('파형',launch(waveform),'locate'),btn('단어',launch(wordEditor),'clock'),btn('반복',launch(lineLoop),'repeat'));
 const valid=draft&&draft.start===row.start&&draft.original===row.text;
 field.value=valid?draft.text:row.text;field.style.height='105px';field.setAttribute('aria-label','가사');
 const shift=doc.adjust+delta;
 // Keep edits relative to the source, even when a global adjustment is made later.
 const savedTime=valid?editTime(draft.stamp):NaN;
 // Older drafts have no saved offset. Preserve custom times when ambiguous.
 const oldShift=valid&&Number.isFinite(draft.shift)?draft.shift:savedTime===row.start?0:shift;
 stamp.value=!valid?clock(row.start+shift,true):Number.isFinite(savedTime)?
  clock(savedTime-oldShift+shift,true):draft.stamp;
 stamp.setAttribute('aria-label','가사 시작 시각');
 const remember=()=>save({start:row.start,stamp:stamp.value,text:field.value});
 field.oninput=stamp.oninput=remember;
 if(valid)action(box,'임시 수정 취소 · 저장된 줄로 복귀','undo',()=>{forget(key);editLine(i)});
 box.append(node('h3','','시작 시각 · 분:초.밀리초'),stamp);
 const g=group(box);for(const n of [-100,0,100])g.append(btn(n?signed(n):'현재 시각',()=>{
  const current=editTime(stamp.value);
  if(n&&!Number.isFinite(current))return toast('올바른 시각을 입력하세요.');
  pulse(true);stamp.value=clock(n?current+n:captureLyricTime(),true);remember()
 }));
 if(doc.sub)box.append(node('p','','종료 시각 '+clock(row.end+doc.adjust+delta,true)+' 이전으로 지정하세요.'));
 box.append(node('h3','','가사 · 번역은 || 뒤에 입력하세요'),field);
 action(box,'이 줄에 적용','check',()=>{
  if(!checkLyricSession(session))return;
  const target=editTime(stamp.value);
  if(!Number.isFinite(target))return toast('올바른 시각을 입력하세요.');
  const shifted=sourceTime(target);
  if(shifted<0)return toast('전체 보정값을 먼저 줄여 주세요.');
  try{
   const next=editRow(doc,i,shifted,doc.sub?field.value:field.value.replace(/\n/g,' '));
   if(setEdit(next.raw,delta,{session,expected:doc.rows.length,consume:[key]})){seekDisplayTime(target);openEditor()}
  }catch(e){toast(e.message)}
 });
}
function exportFile(){
 if(!doc.rows.length)return toast('시간 정보가 있는 가사가 필요합니다.');
 const report=exportCheck(doc,delta,lengthMs,'lrc');
 let text;try{text=checkLyricSize(exportLyrics(doc,delta))}catch(e){return toast(e.message)}
 const fn=()=>{
  closeSheet();
  if(report.details.some(x=>x.kind!=='overlap'))toast('싱크 경고가 있는 가사입니다. 저장한 파일을 확인해 주세요.');
  send('save',{id,text});
 };
 if(doc.notes.length||doc.rows.some(r=>r.start+doc.adjust+delta<0))confirmSheet('시간을 읽지 못한 줄은 제외되고 음수 시각은 0으로 바뀝니다. 내보낼까요?',fn);
 else fn();
}
function syncReport(){
 const dialog=sheet('싱크 검사','syncReport'),report=diagnose(doc,delta,lengthMs,{reading:twoLineReading()});
 if(doc.groups)dialog.append(node('p','','같은 시각의 다국어 가사 '+doc.groups+'개를 함께 표시합니다.'));
 for(const m of report.messages.length?report.messages:['확인 가능한 시간 오류가 없습니다.'])dialog.append(node('p','',m));
 action(dialog,'편집기로 돌아가기','left',openEditor)
}
function openEditor(){
 const session=lyricSession();
 if(!loaded)return toast('가사를 불러오는 중입니다.');
 const top=sheetType==='edit'?$('content').scrollTop:0;
 const box=sheet('싱크 편집','edit');
 if(!doc.rows.length){
  action(box,'싱크 검수 도구','locate',studioPanel);
  action(box,'편집 이력','undo',revisions);
  if(undo.length)action(box,'이전 가사 복원','undo',restoreEdit);
  action(box,'가사 파일 연결','folder',()=>pickLyrics(song));action(box,'가사 입력 · 시간 찍기','pen',rawEditor);
  box.append(node('p','','이 곡에 시간 정보가 있는 가사가 없습니다.'));return;
 }
 const head=node('div','editorControls'),toolbar=group(head);
 const pos=btn(clock(captureLyricTime(),true),()=>{const e=$('editRows').children[active];if(e)box.scrollTop+=e.getBoundingClientRect().top-head.getBoundingClientRect().bottom-12});pos.id='editorTime';
 const p=btn(playing?'정지':'재생',toggle,playing?'pause':'play');p.id='editorPlay';
 toolbar.append(p,pos,btn('저장',formats,'save','accent'));
 const adjust=group(head);
 adjust.append(btn('−0.1초',()=>nudge(-100,session)),node('b','',signed(delta)),btn('+0.1초',()=>nudge(100,session)));
 const fine=group(head);fine.append(btn('−10 ms',()=>nudge(-10,session)),btn('초기화',()=>nudge(-delta,session)),btn('+10 ms',()=>nudge(10,session)));
 const tools=group(head),back=btn('취소',restoreEdit,'undo');back.disabled=!undo.length;
 const report=diagnose(doc,delta,lengthMs,{reading:twoLineReading()});
 tools.append(back,btn('원문',rawEditor),btn('검사 '+report.messages.length,syncReport));
 box.append(head);
 action(box,'싱크 검수 · 타임라인','locate',studioPanel);
 const shortcuts=group(box);
 shortcuts.append(btn('파형 싱크',()=>waveform(),'locate'),btn('단어 시간',()=>wordEditor(),'clock'),btn('이력',revisions,'undo'));
 group(box).append(btn('찾기 · 바꾸기',()=>replacePanel(),'search'),btn('전후 비교',compareRecent,'list'));
 group(box).append(btn('듀엣 · 줄 편집',()=>structure()),btn('연습 설정',practice));
 box.append(node('p','tiny','시간을 눌러 이동하거나 가사를 눌러 한 줄씩 수정하세요.'));
 const root=node('div'),drafts=rowDraftIndex('line').records;root.id='editRows';
 doc.rows.forEach((r,i)=>{
  const el=node('div','row'),ts=r.start+delta+doc.adjust;
  if(drafts.has(i))el.title='임시 수정';
  el.append(btn(clock(ts,true),()=>seekLyric(r),null,'stamp'),btn((el.title?'✎ ':'')+(report.bad.has(i)?'⚠ ':'')+(rowText(r)||'♪'),()=>{if(checkLyricSession(session))editLine(i)},null,'line'));root.append(el)
 });box.append(root);markLine();box.scrollTop=top
}
function options(){
 const box=sheet('재생 중','nowMenu');
 box.append(songBadge(song,true));
 const quick=group(box);
 quick.append(btn('셔플',()=>{closeSheet();$('shuffle').click()},'shuffle',shuffled?'on':''),
  btn(['반복','전체','한 곡'][repeat],()=>{closeSheet();$('repeat').click()},repeat===2?'one':'repeat',repeat?'on':''),btn(speed+'×',speedPanel));
 if(musicLayout()){
  action(box,'플레이리스트에 추가…','add',()=>toList(song));
  songTools33(box,song)
 }
 action(box,(musicLayout()?'잠자기 타이머':'취침 타이머')+(sleepAfter?' · 곡 종료 후':timerLeft?' · '+Math.ceil(timerLeft/60000)+'분 남음':''),'clock',musicLayout()?musicSleep:sleepPanel);
 action(box,'곡별 연습 설정','clock',practice);
 action(box,'구간 반복 · 북마크','repeat',bookmarks);
 songPinButton(box,song);
 action(box,'아티스트로 이동','note',()=>openDetail(song,'artist'));
 action(box,'앨범으로 이동','list',()=>openDetail(song,'album'));
 if(!musicLayout())action(box,'플레이리스트에 추가','add',()=>toList(song));
 box.append(node('h3','menuSection','가사와 연습'));
 action(box,'싱크 편집','pen',openEditor);
 action(box,'싱크 검수 · 타임라인','locate',studioPanel);
 action(box,listening?'감상 화면 접기':'전체 화면 감상',listening?'down':'expand',()=>setListening(!listening));
 if(!splitView()&&!listening)action(box,'보관함으로','down',()=>{closeSheet();chooseView('library')});
 action(box,'전체 화면 가사','words',()=>fullLyrics());
 if(doc.rows.length)action(box,'싱크 도구 · 파형과 구간 반복','locate',()=>editTools());
 action(box,'이 곡의 가사 모양','words',styleForSong);
 action(box,'가사 검색','search',lyricFinder);
 action(box,'가사 파일 연결','words',()=>pickLyrics(song));
 box.append(node('h3','menuSection','곡 정보와 설정'));
 action(box,'크레딧과 음질','wave',()=>creditsPanel(song));
 action(box,'곡 정보와 표지','pen',()=>trackInfo(song));
 action(box,'별점과 태그','heart',()=>labelPanel(song));
 action(box,'곡별 음량 보정 · '+(trims[song.id]||0)+' dB','settings',()=>volumePanel(song));
 action(box,'사운드 설정','settings',soundPanel);
 action(box,'화면과 가사','words',themePanel);
 if(!isDemo(song)){const key=song.id;action(box,'비슷한 파일명 찾기','search',()=>send('lyricCandidate',{id:key}))}
 action(box,'출력 기기 싱크','clock',syncDevice);
 if(song.missing||song.temporary)action(box,song.temporary?(song.missing?'읽기 권한 다시 받기':'파일 선택으로 연결 유지'):'음원 파일 다시 연결','locate',()=>reconnect(song));
 action(box,'설정','settings',settings)
}
let point=-1;
function bookmarks(){
 const box=sheet('구간 반복 · 북마크'),g=group(box);
 g.append(btn(point<0?'A 시작':'A '+loopTime(point),()=>{point=time;bookmarks()}),btn('B 끝',()=>{
  if(point<0||time-point<300)return toast('시작점에서 0.3초 이상 떨어진 끝점을 선택하세요.');
  send('loop',{a:point,b:time});point=-1;closeSheet()
 }),btn('해제',()=>{point=-1;send('loop');closeSheet()}));
 action(box,'구간 연습 · 프리셋','list',trainingList);
 action(box,'모든 북마크 검색','search',findMarks);
 const list=marks[id]||[];
 action(box,short(time)+' 북마크 추가','add',()=>editBookmark(Math.round(time)));
 list.forEach((m,i)=>{
  const ms=markTime(m),r=node('div','row'),b=btn('',()=>{closeSheet();seekResult(ms)},'play','track');
  b.append(desc(m.name||clock(ms,true),[m.name?clock(ms,true):'',m.note].filter(Boolean).join('  ·  ')));
  r.append(b,iconBtn('pen','이름과 메모 수정',()=>editBookmark(ms,i)),iconBtn('trash','삭제',()=>confirmSheet('북마크를 삭제할까요?',()=>saveMarks(list.filter((x,n)=>n!==i)))));box.append(r);
 });
}
let autoContinue=false;
function state(s){
 round=s.round||0;sleepAfter=!!s.sleepAfter;
 activeOverlap=Number.isFinite(s.overlapAt)&&s.overlapAt>=0?s.overlapAt:null;
 if(s.sound)Object.assign(soundSettings,s.sound);
 const changed=s.id!==id,routeChange=s.route!==undefined&&s.route!==route;
 const transportChange=repeat!==s.repeat||speed!==s.speed||autoContinue!==!!s.continuation;
 autoContinue=!!s.continuation;
 if(s.route!==undefined){route=s.route;routeLabel=s.routeLabel}
 if(s.queue&&s.shuffled!==undefined){shuffled=s.shuffled;linear=shuffled?s.linear.slice():s.queue.slice()}
 if(s.queue){
  const previous=queue;
  queue=s.queue.filter(k=>byID.has(k));
  if(!changed&&sheetType==='queue'&&(queue.length!==previous.length||queue.some((k,i)=>k!==previous[i])))$('queueSearch')?.refreshQueue();
 }
 if(!s.id||!lookup(s.id))return;
 id=s.id;song=lookup(id);time=s.at;lengthMs=s.duration||song.duration||0;
 repeat=s.repeat;speed=s.speed;loopA=s.a;loopB=s.b;timerLeft=s.timer;
 $('miniLoop').classList.toggle('on',loopA>=0);$('miniLoop').setAttribute('aria-pressed',loopA>=0);
 const toggleChange=playing!==s.playing;playing=s.playing;backdrop.playback(playing);
 if(toggleChange&&playing&&mode==='lyric')monitorLyricBudget();
 if(toggleChange&&releaseState.ready)updateBanner(releaseState);
 const newStats=s.statsRevision!=null&&statsRevision!==s.statsRevision;
 if(s.statsRevision!=null)statsRevision=s.statsRevision;
 if(newStats||toggleChange||changed||playing&&s.ready&&!statsReady)refreshListening(newStats||changed);
 statsReady=s.ready;
 if(changed){
  endTravel();abortScrub();stopCascade();stopBrowsing();applySongStyle();hiddenLine=-1;revealed=false;undo=[];point=-1;hold=0;active=-2;loaded=false;doc=parseLyrics('');delta=0;
  if(sheetType==='queue'){
    $('queueSearch')?.refreshQueue();
  }
  if(sheetType&&!sheetTargets&&!['tabEdit','daily','recentPlays','listDesign','newList','appearance','charts','queue','sound','theme','motion','backup','route','multi','editList','restore','restoreConfirm','combine','addLocalSongs','listConflict','listConfirm','listTarget','shelfOptions'].includes(sheetType)){closeSheet();toast('재생곡이 변경되었습니다.')}
  $('mini').hidden=false;$('title').textContent=$('miniName').textContent=song.title;$('artist').textContent=song.artist;
  updateArtwork(song);refreshQuickCover();
  paintHeart();renderLines();
  if(splitView()&&!immersive&&mode!=='queue')changeMode(song.lyrics||pref('edit.'+id,null)?'lyric':'cover');
  for(const r of document.querySelectorAll('#shelf [data-id]')){
   const current=sameRecording(r.dataset.id,id);
   r.classList.toggle('current',current);
   if(r.classList.contains('searchHit'))for(const b of r.querySelectorAll('[data-enqueue]'))b.disabled=cannotEnqueue(lookup(r.dataset.id));
  }
  send('read',{id});
 }
 if(sheetType==='route'&&(routeChange||toggleChange))syncDevice();
 if(sheetType==='updates'&&toggleChange)updater('status');
 notePlaying();
 if(changed||toggleChange)resetControls();
 if(changed||toggleChange||s.queue||transportChange){
  if(mode==='queue')drawQueue(!changed);
  for(const k of ['play','miniPlay'])icon($(k),playing?'pause':'play',playing?'일시 정지':'재생');
  if($('editorPlay'))$('editorPlay').replaceChildren(svg(playing?'pause':'play'),playing?'정지':'재생');
  $('repeat').classList.toggle('on',repeat>0);icon($('repeat'),repeat===2?'one':'repeat',['반복 끔','전체 반복','한 곡 반복'][repeat]);
  $('shuffle').classList.toggle('on',shuffled);miniState();
  $('speed').textContent=Number(speed.toFixed(2))+'×';
 }
 const loopLabel=round?(round+' / '+(s.limit||'∞')+'회'+(s.waiting?' · '+(round===1?'시작 ':'휴식 ')+Math.ceil(s.waiting/1000)+'초':'')):sleepAfter?'곡 종료 후 정지':loopA>=0?'A '+loopTime(loopA)+'  –  B '+loopTime(loopB):timerLeft?'취침 '+Math.ceil(timerLeft/60000)+'분':'';
 if($('loopText').textContent!==loopLabel)$('loopText').textContent=loopLabel;
 if($('quality').hidden!==!!loopLabel)$('quality').hidden=!!loopLabel;formatBadge(song);
 paint(changed||routeChange||transportChange);
}
window.receive=(type,msg)=>{
 if(type==='updates'){updateBanner(msg);return}
 if(type==='feedbackTest'){
  if($('feedbackTest')&&prefs.haptics!==false)$('feedbackTest').textContent=msg.accepted?'기기가 진동 요청을 받았습니다':'기기 진동 설정을 확인하세요';
  return
 }
 if(type==='facts'){showFacts(msg);return}
 if(type==='albumDates'){receiveDates(msg);return}
 if(type==='environment'){lyricVisibility(msg.visible);if(typeof msg.night==='boolean'){const changed=androidNight!==msg.night;androidNight=msg.night;paintAppearance();if(changed)updateSystemBars()}if(!msg.visible)savePlace();backdrop.environment(msg);syncMotion(!msg.visible);layoutPlayer();if(!msg.visible)cancelAnimationFrame(fillFrame);return}
 if(type==='insets'){
  const style=document.documentElement.style;
  style.setProperty('--safe-top',msg[0]/devicePixelRatio+'px');
  style.setProperty('--safe-bottom',msg[1]/devicePixelRatio+'px');
  if(pendingShelf)requestAnimationFrame(settleShelf);
  if(mode==='lyric')requestAnimationFrame(()=>paint(true));
  return
 }
 if(type==='lyricAudit')return auditResult(msg);
 if(type==='lyricCandidate'){
  const track=lookup(msg.id);if(!track)return;
  return confirmSheet(track.title+'에 '+msg.name+' 파일을 연결할까요?'+(link(track)?' 기존 가사와 보정값을 교체합니다.':''),()=>send('acceptCandidate',{id:msg.id,key:msg.key}))
 }
 if(type==='comparisonFile')return comparisonFile(msg);
 if(studioEvent(type,msg))return;
 if(type==='genres'){acceptGenres(msg);return}
 if(type==='listArt'){photoResult(msg);return}
 if(type==='replayLog'){receiveReplay(msg);return}
 if(type==='dayLog')return sheetType==='recentPlays'?showRecentPlays(msg):showDays(msg);
 if(type==='statistics'){
  rawListening=msg;latestStats=recordingStats(rawListening);
  if(visibleStatistics()==='statistics')requestShelfUpdate();
  if(sheetType==='charts')chartPanel($('content').dataset.metric);
  if(sheetType==='artistInfo')$('content').querySelector('.rankedSongs')?.refresh();

  return
 }
 if(type==='lineHits')return showOccurrences(msg);
 if(type==='lyricMatches')return lyricResults(msg);
 if(type==='playlistFile')return importList(msg);
 if(type==='duplicates')return duplicatePanel(msg);
 if(type==='batchSaved'){scheduleBackup();toast(msg.count===msg.requested?msg.count+'곡에 적용했습니다.':msg.requested+'곡 중 '+msg.count+'곡에만 적용했습니다. 저장 공간을 확인하세요.');return}
 if(type==='batch'){batch.push(...msg);return}
 if(['restoreData','restoreReadFailed','restoreCanceled'].includes(type)){
  const req=readingBackup;
  if(!req||sheetType!=='backup'||req.ticket!==(type==='restoreData'?msg.ticket:msg))return;
  readingBackup=null;
  if(type==='restoreData'&&validBackup(msg.values))return offerRestore({...msg,label:req.label});
  backups();resumeBackup(false);
  if(type!=='restoreCanceled')toast('백업이 바뀌었거나 읽을 수 없습니다. 파일과 날짜를 확인하세요.');
  return
 }
 if(type==='backupFailed'||type==='deferredBackupFailed'){
  const [job,why]=String(msg).split('/');
  if(!backupJob||job!==backupJob)return;
  backupJob=null;dirty=true;
  if(type==='deferredBackupFailed'){retrySlot=true;retryFull=why==='full'}
  if(why==='changed'){if(sheetType==='backup')backups();return toast('사본이 변경되었습니다. 다시 확인하세요.')}
  if(!pendingRestore&&!rollback)toast(why==='full'?'복구용 사본 3개를 보호하고 있습니다. 사본을 확인한 후 지금 백업을 누르면 일반 백업으로 교체됩니다.':'백업에 실패했습니다. 저장 공간과 가사 파일 크기를 확인하세요.');
  return
 }
 if(type==='restorePointFailed'){
  if(pendingRestore?.ticket===msg)revert('복구 전 백업을 저장하지 못했습니다. 저장 공간을 확인하세요.');
  return
 }
 if(type==='recoveryNeeded'){
  $('busy').hidden=false;$('busy').textContent='복구를 마치지 못했습니다. 저장 공간을 확보하고 앱을 다시 시작하세요.';return
 }
 if(type==='restoreReady'){
  if(pendingRestore&&pendingRestore.ticket===msg)try{
   const request=pendingRestore;pendingRestore=null;
   const encoded=Object.fromEntries(Object.entries(request.values).map(([k,v])=>[k,JSON.stringify(v)]));
   rollback=request.ticket;
   if(!Android.restoreRecords(request.generation,JSON.stringify(encoded),JSON.stringify({...request.parts,_ticket:request.ticket})))revert()
  }catch{revert()}
  return;
 }
 if(type==='batchStart'){batch=[];return}
 if(type==='restoreHistoryFull'){
  if(rollback&&rollback===msg)revert('편집 이력을 모두 보관할 수 없어 복구를 중단했습니다. 곡별 이름 붙인 버전은 12개까지입니다. 이력을 제외하거나 저장한 버전을 확인하세요.');
  return
 }
 if(type==='restoreResourcesTooLarge'){
  if(rollback&&rollback===msg)revert('복구 결과가 백업 한도(보관함 32 MiB, 이력·표지·가사·곡 정보 합계 128 MiB)를 넘습니다. 기존 자료를 유지했습니다. 복구 항목을 줄여 주세요.');
  return
 }
 if(type==='restoreFailed'||type==='restoreTooLarge'){
  if(rollback&&rollback===msg)revert(type==='restoreTooLarge'?'복구 후 데이터가 백업 한도(20 MiB)를 넘습니다. 항목을 다시 선택해 주세요.':undefined);
  return
 }
 if(type==='health')return diagnostics(msg);
 if(type==='snapshotSaved'){
  if(!backupJob||msg.job!==backupJob)return;
  backupJob=null;retrySlot=false;
  try{localStorage.setItem('snapshotRevision',String(msg.revision))}catch{}
  dates=msg.dates;retryFull=!!dates[4];
  if(sheetType==='backup'&&!readingBackup)backups();
  if(dirty)scheduleBackup();
  return
 }
 if(type==='dates'){dates=msg;retryFull=!!dates[4];if(sheetType==='backup'&&!readingBackup)backups();return}
 if(type==='stamp'){
  if(pendingStamp&&pendingStamp.token===msg.token){
   const req=pendingStamp;pendingStamp=null;
   if(['tap','words','review','timeline'].includes(sheetType)&&id===req.id&&msg.id===id&&Number.isFinite(msg.at))req.accept(captureLyricTime(msg.at))
  }
  return;
 }
 if(type==='state'){state(msg);return}
 if(type==='catalog'){
  const oldRevision=song?.revision;
  const initial=!backupReady;
  if(initial)restoreBrowserSettings(prefs.browserSettings);
  if(msg.dates){dates=msg.dates;retryFull=!!dates[4]}
  if(initial&&msg.protectedBackup&&!dates.slice(2).some(Boolean))retrySlot=true;
  tracks=msg.tracks||batch;batch=[];
  readLibraryView();for(const t of tracks){applyCredit(t);indexTrack(t)}
  backupReady=true;
  if(!initial||!dates[0]||dirty)scheduleBackup();
  byID=new Map(tracks.map(t=>[t.id,t]));
  for(const k of deletedRegistrations)if(lookup(k))deletedRegistrations.delete(k);
  indexRegistrations();validateSheetTargets();refreshSelection();latestStats=recordingStats(rawListening);rememberPinGroups();
  for(const [key,{token,related}] of [...pendingRemovals])completeRemoval(key,token,related,true);
  refreshCatalogSheet();
  // Failed receipts stay pending until a later catalog update or restart.
  if(msg.next){
   clearTimeout(searchTimer);librarySlots.clear();pendingShelf=null;awayScroll=null;searchListReturn=null;
   showDemos=false;store('demo',false);inside=null;searchCategory=null;tab=0;
   $('query').value='';$('searchbox').hidden=true;songFilter='all';resultKind='all';
  }
  // Refresh the data immediately. Keep live buttons attached during a gesture
  // only if none of their registrations disappeared or became unavailable.
  const holdCatalog=!initial&&!msg.next&&(shelfTouches.size||shelfIdle)&&
   collection.every(t=>{const live=lookup(t.id);return live&&inShelf(live)&&live.missing===t.missing&&live.revision===t.revision});
  if(holdCatalog){
   collection=shelfIndex(tracks,showDemos,prefs.sort).source;
   requestShelfUpdate(true)
  }else renderLibrary(!msg.next);
  state(msg.state);
  if(initial){
   if(!msg.next){
    if(musicLayout()&&!pref('musicVisited',false)){goTab(5);store('musicVisited',true)}
    else if(!loadPlace()&&musicLayout())goTab(5);
   }
   placeReady=true;queuePlace();
   offerDrafts();
   if(isolatedCount)toast('손상된 저장 항목 '+isolatedCount+'건을 따로 보관하고 나머지를 열었습니다.');
   panes();send('trims',{values:trims});send('unplug',{enabled:prefs.pauseUnplug!==false});
   const audio=pref('audioPrefs',null);
   if(!audio&&msg.state.sound)store('audioPrefs',soundSettings);
   if(audio&&JSON.stringify(audio)!==JSON.stringify(soundSettings))send('sound',audio);
  }
  if(song){
   $('title').textContent=$('miniName').textContent=song.title;$('artist').textContent=song.artist;
   updateArtwork(song);
  }
  if(oldRevision!==undefined&&oldRevision!==song?.revision&&song&&!isDemo(song)){
   if(pref('edit.'+id,null))toast('새 가사 파일을 확인했습니다. 앱에서 편집한 내용을 유지합니다.');
   else send('read',{id})
  }
  if(msg.play&&lookup(msg.next))startTrack(lookup(msg.next),collection);
  else if(!msg.state.id||!lookup(msg.state.id)||msg.next&&isDemo(lookup(msg.state.id))&&!playing){
   const first=(inShelf(lookup(msg.next))&&lookup(msg.next))||collection.find(t=>!t.missing)||collection[0];if(first){linear=ids(collection);send('select',{id:first.id,queue:linear})}
  }
  return;
 }
 if(type==='lyrics'){
  if(msg.replace){
   const prev=pref('edit.'+msg.id,null);
   if(prev||msg.id===id&&loaded)send('remember',{id:msg.id,raw:prev?.raw??doc.raw,delta:prev?.delta??delta});
   scheduleBackup();const archived=detachLyrics(msg.id);const t=lookup(msg.id);if(t){t.lyrics=true;t.manual=true}
   toast(archived?'가사를 연결했습니다.':'저장 공간 부족 · 이전 원문 초안을 편집기에 유지했습니다.');renderLibrary(true);
  }
  if(msg.id!==id)return;
  const saved=pref('edit.'+id,null);
  if(msg.replace&&loaded)saveUndo();
  const previous=doc,previousDelta=delta;
  loadLyrics(saved?.raw??msg.text,saved?.delta??0);
  if(previous.raw!==doc.raw||previousDelta!==delta||previous.ttml!==doc.ttml||
     previous.notes.length!==doc.notes.length||previous.notes.some((note,n)=>note!==doc.notes[n])){
   if(pendingStamp?.timeline)pendingStamp=null;
   refreshLyricSheet(previous)
  }
  if(pendingDraft&&pendingDraft.split('.')[1]===id){const key=pendingDraft;pendingDraft=null;continueDraft(key)}
  if(pendingLyric?.id===id){jumpToText(pendingLyric);pendingLyric=null}
  if(!doc.rows.length&&immersive)fullLyrics(false);
  if(!doc.rows.length&&msg.text.trim()&&msg.replace)rawEditor();
  return;
 }
 if(type==='busy'){$('busy').hidden=!msg;$('busy').textContent=msg;return}
 if(type==='removed'){
  const key=typeof msg==='string'?msg:msg?.id;
  if(typeof key!=='string'||!/^[a-f0-9]{32}$/.test(key))return;
  completeRemoval(key,msg?.token,Array.isArray(msg?.related)?msg.related:[]);
  return
 }
 if(type==='error')pendingDraft=null;
 if(type==='message'||type==='error')toast(msg);
};
$('shade').onclick=e=>{if(e.target===$('shade'))closeSheet()};
click('close',closeSheet);
for(const k of ['play','miniPlay'])click(k,toggle);
for(const k of ['next','miniNext'])click(k,()=>send('next'));
click('prev',()=>send('prev'));
click('speed',speedPanel);
click('showUpdate',()=>updatePanel());click('hideUpdate',()=>updater('hide'));
click('settings',settings);click('more',options);click('add',addMenu);
click('edit',openEditor);click('heart',()=>favorite(song));
click('repeat',()=>{const value=(repeat+1)%3;send('repeat',{value});toast(['반복 끔','전체 반복','한 곡 반복'][value])});
click('shuffle',()=>{
 rememberQueue();
 if(!shuffled){linear=playbackKeys(queue,id);queue=shuffledCopy(linear,id)}else queue=playbackKeys(linear,id);
 shuffled=!shuffled;send('queue',{queue,shuffled,linear:shuffled?linear:[]});$('shuffle').classList.toggle('on',shuffled);miniState();
});
click('find',()=>{
 if(tab>=3&&!inside)goTab(0);
 if($('searchbox').hidden)resultKind='all';
 $('searchbox').hidden=false;
 if(tab===0&&!inside)renderLibrary();
 $('query').focus()
});
click('clear',()=>{
 clearTimeout(searchTimer);resultKind='all';$('query').value='';
 if(musicLayout()&&tab===0&&!inside&&!$('searchbox').hidden){
  visitMusic(searchOrigin);librarySlots.delete('music:search');return
 }
 $('searchbox').hidden=true;renderLibrary()
});
$('query').oninput=()=>{clearTimeout(searchTimer);if(tracks.length>500)searchTimer=setTimeout(renderLibrary,85);else renderLibrary()};
[...$('tabs').children].forEach((b,i)=>b.onclick=()=>visitTab(i));
click('up',exitDetail);
const listTools=node('div','group');listTools.id='listTools';listTools.hidden=true;$('shelf').before(listTools);
const multiButton=btn('선택',selectTracks);multiButton.id='multi';$('sort').before(multiButton);
$('query').maxLength=120;$('query').placeholder='곡, 아티스트, 앨범, 태그';
$('query').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){rememberTerm($('query').value);$('query').blur();renderLibrary()}};
$('clear').before(iconBtn('clock','최근 검색어',previousSearches));
$('sort').setAttribute('aria-label','정렬 및 필터');
click('sort',()=>{const b=sheet('정렬 및 필터');action(b,'상세 검색','search',()=>advancedPanel(inside?.advanced));action(b,'별점 · 태그 필터','sort',()=>rulePanel());action(b,'북마크 검색','locate',findMarks);sortNames.forEach((text,n)=>action(b,text,prefs.sort===n?'check':'sort',()=>{if(detailLayout()&&!inside&&[0,1,2].includes(tab))store('shelfOrder.'+(tab===1?'albums':'songs'),'editor');prefs.sort=n;applyPrefs();closeSheet();renderLibrary()}))});
click('all',()=>startTrack(displayed.find(t=>!t.missing)||displayed[0],displayed));
click('mix',()=>{const playable=displayed.filter(t=>!t.missing);startTrack(playable[Math.floor(Math.random()*playable.length)]||displayed[0],displayed,true)});
click('listen',()=>setListening(true));click('fold',()=>setListening(false));
click('miniOpen',()=>{if(musicLayout()&&!splitView()){changeMode(lastKey===id&&lastPane?lastPane:'cover');chooseView('player');return}if(document.body.classList.contains('browsingWide'))return miniShow(lastKey===id&&lastPane?lastPane:'cover');if(!splitView())changeMode(lastKey===id&&lastPane?lastPane:doc.rows.length||song?.lyrics?'lyric':'cover');chooseView('player')});click('back',()=>chooseView('library'));
click('lyricMode',()=>changeMode(mode==='lyric'?'cover':'lyric'));
click('translate',quickLyricLayers);
click('quality',()=>{if(song)qualitySummary(song)});
click('miniTools',miniTools);
click('songFilter',filterMenu);
click('output',()=>{
 const box=sheet('오디오 출력');
 box.append(node('p','',routeLabel||'재생을 시작하면 현재 출력 기기가 표시됩니다.'));
 action(box,'출력 기기 선택','output',()=>{closeSheet();send('output')});
 action(box,'출력 기기 싱크','clock',syncDevice);
});
click('cover',()=>changeMode(mode==='lyric'?'cover':'lyric'));
click('caption',()=>changeMode('lyric'));
click('coverMode',()=>changeMode('cover'));
installPlaybackFeedback();installScrub();
window.addEventListener('resize',()=>{panes();waveView?.paint();$('shelf').onscroll?.();$('content').onscroll?.();if((view==='player'||splitView())&&mode==='lyric')requestAnimationFrame(()=>paint(true))});
initMusic();bindPersonal();bindLibrary();attachStudio();stageEvents();applyPrefs();changeMode('cover');send('ready');

