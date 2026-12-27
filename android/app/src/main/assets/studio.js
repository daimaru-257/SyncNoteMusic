'use strict';
const layerNames=['원문','발음','번역'];
function layersOf(row,reading=false){
 const p=row.text.replace(duetTag,'').split('||').map(s=>s.trim());
 if(reading===true&&p.length===2)return [p[0],p[1],''];
 return [p[0],p.length>2?p[1]:'',p.length>1?p.slice(p.length>2?2:1).join('||'):''];
}
function packLayers([a,b,c],reading=false){
 if(b||reading&&c)return a+'||'+b+'||'+c;
 return c?a+'||'+c:a;
}
function firstStamp(s,fallback){
 const t=parseTime(s.match(/^<([^>]+)>/)?.[1]||'');
 return Number.isFinite(t)?t:fallback;
}
function ttmlTime(str){
 if(!str)return null;
 const unit=/^(\d+(?:\.\d+)?)(ms|s|m|h)$/.exec(str);
 if(unit)return Math.round(+unit[1]*({h:3600000,m:60000,s:1000,ms:1})[unit[2]]);
 const t=/^(?:(\d+):)?(\d+):([0-5]\d)(?:[.,](\d+))?$/.exec(str);
 if(!t)return NaN;
 return ((+t[1]||0)*3600+(+t[2])*60+(+t[3]))*1000+Math.round(Number('0.'+(t[4]||'0'))*1000);
}
function parseTTML(source){
 const fail=()=>({...parseLyrics(''),raw:source,notes:['TTML 형식과 시간 정보를 확인하세요. 외부 선언은 지원하지 않습니다.']});
 if(/<!DOCTYPE|<!ENTITY/i.test(source)||source.length>3000000)return fail();
 try{
  const xml=new DOMParser().parseFromString(source,'application/xml'),root=xml.documentElement;
  if(root.localName!=='tt'||xml.querySelector('parsererror'))return fail();
  const attr=(e,k)=>Array.from(e.attributes).find(a=>a.localName===k)?.value||'';
  const list=(e,k)=>Array.from(e.getElementsByTagNameNS('*',k));
  const lang=e=>attr(e,'lang').replace(/[^a-zA-Z0-9-]/g,'').slice(0,35);
  const langs=[lang(root),'',''],lines=[],agents=new Map(),notes=[],byTime=new Map();
  for(const a of list(root,'agent')){
   const key=attr(a,'id');if(key)agents.set(key,attr(a,'type')==='group'?'AB':key==='B'||key==='v2'?'B':key==='A'||key==='v1'?'A':agents.size?'B':'A');
  }
  const voice=k=>{if(!k)return '';if(!agents.has(k))agents.set(k,({v1:'A',v2:'B',A:'A',B:'B',AB:'AB'})[k]||(!agents.size?'A':'B'));return agents.get(k)};
  function range(e,parent){
   const b=ttmlTime(attr(e,'begin')),z=ttmlTime(attr(e,'end')),d=ttmlTime(attr(e,'dur'));
   // Clock-based lyric files sometimes repeat an absolute clock inside a timed paragraph.
   const abs=parent.start>0&&b>=parent.start&&attr(e,'begin').includes(':')&&parent.start+b>=parent.end;
   const base=abs?0:parent.start,start=base+(b??0),end=Math.min(parent.end,z!=null?base+z:Infinity,d!=null?start+d:Infinity);
   if(!Number.isSafeInteger(start)||start>3599999999||!(end>start))throw Error();
   return {start,end};
  }
  const paragraphs=list(root,'p');
  paragraphs.forEach((p,index)=>{
   try{
    let parent={start:0,end:Infinity},anc=[];
    for(let e=p.parentElement;e;e=e.parentElement)anc.unshift(e);
    for(const e of anc)parent=range(e,parent);
    const window=range(p,parent),main=voice(attr(p,'agent')||anc.map(a=>attr(a,'agent')).filter(Boolean).pop());
    const tracks=new Map(),original=langs[0]||lang(p);if(!langs[0])langs[0]=original;
    const key=window.start+'/'+main,translation=!!(lang(p)&&lang(p)!==original&&byTime.has(key));
    function visit(e,span,k,v,depth){
     if(depth>60)throw Error();
     const role=attr(e,'role'),l=lang(e);
     if(/roman|pronunc|translit/i.test(role))k=1;
     else if(/translat/i.test(role)||e!==p&&l&&original&&l!==original&&k===0)k=2;
     if(/x-bg|chorus/i.test(role))v=v==='B'?'A':'B';
     else if(attr(e,'agent'))v=voice(attr(e,'agent'));
     if(l&&(k||!langs[0]))langs[k]=l;
     if(!tracks.has(v))tracks.set(v,['','','']);
     const cells=tracks.get(v);
     let stamp=e!==p&&attr(e,'begin')?span.start:null;
     for(const c of e.childNodes){
      if(c.nodeType===3||c.nodeType===4){
       let s=c.nodeValue.replace(/\s+/g,' ');if(!s.trim()&&/[\n\r]/.test(c.nodeValue))continue;
       if(stamp!=null&&s.trim()){cells[k]+='<'+clock(stamp,true)+'>';stamp=null}
       cells[k]+=protectTimes(s);
      }else if(c.nodeType===1){
       if(c.localName==='br')cells[k]+=' ';
       else if(c.localName==='span'){
        visit(c,range(c,span),k,v,depth+1);
       }
      }
     }
     if(e!==p&&(attr(e,'end')||attr(e,'dur'))&&span.end<window.end&&cells[k].trim()&&!e.children.length){
      cells[k]+='<'+clock(span.end,true)+'>';
     }
    }
    visit(p,window,translation?2:0,main,0);
    for(const [v,cells] of tracks){
     const parts=cells.map(s=>s.trim().replace(/<([\d:.]+)><\1>/g,'<$1>'));if(!parts.some(Boolean))continue;
     const start=v===main?window.start:firstStamp(parts[0],window.start);
     if(v===main&&!parts[0]&&byTime.has(key)){
      const previous=byTime.get(key);
      for(const k of [1,2])if(parts[k])previous.parts[k]=parts[k];
      lines[previous.index]=previous.prefix+packLayers(previous.parts);
      continue;
     }
     const prefix='['+clock(start,true)+']'+(v?v+': ':'');
     // Record a standalone end even if only the reading/translation remains.
     // A separate language paragraph must first be matched to its primary.
     if(v===main&&parts[0])byTime.set(key,{index:lines.length,prefix,parts});
     if(isFinite(window.end))parts[0]+='<'+clock(window.end,true)+'>';
     lines.push(prefix+packLayers(parts));
    }
   }catch{notes.push((index+1)+'번째 TTML 줄의 시간을 읽지 못했습니다.')}
  });
  if(!lines.length)return fail();
  const parsed=parseLyrics(['[lang:'+langs.map(x=>x||'und').join(',')+']',...lines].join('\n'));
  parsed.ttml=true;parsed.sourceWarnings=new Set(notes);parsed.notes.push(...notes);return parsed;
 }catch{return fail()}
}
function exportTTML(d,offset,length,reading=false){
 exportCheck(d,offset,length,'ttml',reading);
 const esc=s=>showTimes(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const shift=d.adjust+offset,langs=(d.meta.find(s=>/^\[lang:/i.test(s))||'').slice(6,-1).split(',');
 const lang=k=>/^[a-zA-Z][\w-]{0,34}$/.test(langs[k]||'')?langs[k]:'und';
 const out=['<?xml version="1.0" encoding="UTF-8"?>','<tt xmlns="http://www.w3.org/ns/ttml" xmlns:ttm="http://www.w3.org/ns/ttml#metadata" xml:lang="'+lang(0)+'">','<head><metadata><ttm:agent xml:id="A" type="person"/><ttm:agent xml:id="B" type="person"/><ttm:agent xml:id="AB" type="group"/></metadata></head><body><div>'];
 d.rows.forEach((r,i)=>{
  const voice=partOf(r.text),t=r.start+shift;
  const stop=(r.until??r.end??followingRow(d,i)?.start??(length?length-shift:implicitEnd(r,5000)))+shift;
  const parts=layersOf(r,reading);if(!parts.some(s=>(d.sub?s:plain(s)).trim()))return;
  const invalid=()=>{throw Error((i+1)+'번째 줄의 시작·종료 시각을 확인해 주세요.')};
  if(t<0||stop<=t||length&&stop>length)invalid();
  const body=parts.map((s,k)=>{
   if(!s)return '';
   let text='';
   function add(chunk,from,to){
    if(from===to&&!chunk.trim()){text+=esc(chunk);return}
     const start=from+shift,end=to+shift;
    text+=start===t&&end===stop&&!s.startsWith('<')?esc(chunk):'<span begin="'+(start-t)+'ms" end="'+(end-t)+'ms">'+esc(chunk)+'</span>';
   }
   if(d.sub)add(s,r.start,stop-shift);
   else timedSpans(s,r.start,stop-shift,invalid,add);
   return !k?text:'<span ttm:role="'+(k===1?'x-romanization':'x-translation')+'" xml:lang="'+lang(k)+'">'+text+'</span>';
  }).join('');
  out.push('<p begin="'+cueTime(t,'.')+'" end="'+cueTime(stop,'.')+'"'+(voice?' ttm:agent="'+voice+'"':'')+'>'+body+'</p>');
 });
 if(out.length===3)throw Error('시간이 있는 가사가 필요합니다.');
 return [...out,'</div></body></tt>'].join('\n');
}

function shiftChecked(s,diff,start,limit){
 for(const m of s.matchAll(wordPattern)){
  const t=parseTime(m[1])+diff;
  if(!Number.isFinite(t)||t<start||t>limit)throw Error('단어 시간이 허용 범위를 벗어납니다.');
 }
 return shiftWords(s,diff);
}
function intervalChange(d,first,last,diff,voice,offset,length){
 if(!Number.isSafeInteger(diff)||!diff||!d.rows[first]||!d.rows[last]||last<first)throw Error('줄 범위와 이동할 밀리초를 확인해 주세요.');
 const changes=new Map(),blocks=d.sub?d.raw.split(/(\n[ \t]*\n+)/):null;
 const shift=d.adjust+offset,limit=length?length-shift:Infinity,moves=new Map();
 d.rows.forEach((r,i)=>{
  const part=partOf(r.text),pick=i>=first&&i<=last&&(voice==='*'||part===voice);
  const stop=r.until??r.end,start=r.start+(pick?diff:0),end=stop!=null?stop+(pick?diff:0):null;
  if(pick){
   if(start<0||start+shift<0||exceedsTrack(r,d.sub,start,limit)||end!=null&&end>limit)throw Error((i+1)+'번째 줄이 재생 범위를 벗어납니다.');
   changes.set(i,[{start,text:d.sub?r.text:shiftChecked(r.text,diff,start,limit)}]);
   if(blocks)blocks[r.src]=blocks[r.src].replace(/^(\s*)([\d:.,]+)(\s*-->\s*)([\d:.,]+)/m,(_,ws,a,g,b)=>ws+cueTime(start,a.includes(',')?',':'.')+g+cueTime(end,b.includes(',')?',':'.'));
  }
  if(pick)moves.set(i,{start,end});
 });
 checkCueMoves(d.rows,(_,i)=>moves.get(i));
 if(!changes.size)throw Error('선택한 화자의 줄이 없습니다.');
 return blocks?blocks.join(''):rewriteLines(d,changes);
}
function layerChange(d,i,k,value,at,voice,end,offset,length,reading=false,layers=null){
 const r=d.rows[i],parts=layersOf(r,reading),shift=d.adjust+offset,max=length?length-shift:Infinity;
 if(d.sub||!Number.isSafeInteger(at)||at<0||at>=max||value.includes('||')||/[\r\n]/.test(value))throw Error('한 줄의 내용과 시작 시각을 확인하세요.');
 const changes=layers||new Map([[k,{value,at}]]);
 for(const [n,change] of changes){
  if(!Number.isSafeInteger(change.at)||change.at<0||change.at>=max||change.value.includes('||')||/[\r\n]/.test(change.value))throw Error(layerNames[n]+' 내용과 시작 시각을 확인하세요.');
  parts[n]=change.value.trim()
 }
 // All folded languages can carry the same end tag. The shared end is
 // edited separately, and is written back once on the primary layer.
 for(let n=0;n<parts.length;n++)parts[n]=withoutSharedEnd(parts[n],r.start,r.until);
 const anchors=parts.map((s,j)=>!s?Infinity:changes.get(j)?.at??firstStamp(s,r.start));
 const emptyPrimary=!plain(parts[0]).trim();
 if(emptyPrimary&&(changes.has(0)||!parts.slice(1).some(s=>plain(s).trim())))throw Error('원문이나 발음·번역을 남겨 주세요.');
 // An existing empty primary still anchors the group at its original start.
 const start=Math.min(...anchors,emptyPrimary?r.start:Infinity);
 if(end!=null&&(!Number.isSafeInteger(end)||end>max||anchors.some(t=>isFinite(t)&&t>=end)))throw Error('종료 시각은 각 트랙의 시작 이후여야 합니다.');
 for(let j=0;j<3;j++){
  if(!parts[j])continue;
  // The first word without a tag is anchored to the original cue start.
  const original=firstStamp(parts[j],r.start);
  let text=shiftChecked(parts[j],anchors[j]-original,anchors[j],end??max);
  if(anchors[j]>start&&!Number.isFinite(firstStamp(text,NaN)))text='<'+clock(anchors[j],true)+'>'+text;
  parts[j]=text;
 }
 if(end!=null)parts[0]+='<'+clock(end,true)+'>';
 const packed=packLayers(parts,reading);
 if(layersOf({text:packed},reading).some((s,n)=>s!==parts[n]))
  throw Error('트랙 구분 기호와 겹칩니다. 줄 끝의 | 기호나 화자 표기를 확인하세요.');
 const text=(voice?voice+': ':'')+packed;
 if(voice===partOf(r.text))checkRowMove(d,i,start,text);
 return rewriteLines(d,new Map([[i,[{start,text}]]]));
}
function inspectStudio(d,offset,length,reading=false){
 const result=diagnose(d,offset,length,{reading}),issues=result.details.slice(),parts=d.rows.map(row=>layersOf(row,reading));
 const visible=s=>(d.sub?s:plain(s)).trim();
 const expected=[1,2].filter(k=>parts.some(p=>visible(p[k])));
 const seen=new Set(),lines=new Map();
 d.rows.forEach((r,i)=>{
  lines.set(r.src,i);
  const end=r.until??r.end??d.rows[i+1]?.start??(length?length-offset-d.adjust:Infinity);
  const text=visible(parts[i][0]);
  if(!text)issues.push({i,msg:'빈 원문 · 의도한 간주인지 확인'});
  else{
   if(end>r.start&&end-r.start<350)issues.push({i,msg:'표시 시간이 짧습니다 · '+(end-r.start)+' ms'});
   for(const k of expected)if(!visible(parts[i][k]))issues.push({i,msg:layerNames[k]+' 누락'});
   const key=[partOf(r.text),r.start,text].join(':');
   if(seen.has(key))issues.push({i,msg:'같은 시간에 가사가 반복됩니다.'});
   seen.add(key);
  }
 });
 for(const msg of d.notes){
  // A skipped TTML paragraph has no equivalent row in the converted LRC.
  if(d.sourceWarnings?.has(msg)){issues.push({i:-1,msg,sourceOnly:true});continue}
  const number=Number(msg.match(/^\d+/)?.[0])-1;
  const src=d.sub?d.cueSources[number]:number;
  const i=lines.get(src)??-1;
  issues.push({i,msg,src});
 }
 return issues.map(x=>({...x,at:x.i<0?null:d.rows[x.i].start+d.adjust+offset})).sort((a,b)=>(a.at??-1)-(b.at??-1));
}
function studioField(box,label,value,type='text'){
 const el=node('input'),wrap=node('label','studioField',label);el.type=type;el.value=value;el.setAttribute('aria-label',label);
 wrap.append(el);box.append(wrap);return el;
}
function voicePicker(box,v,all=false){
 const el=node('select');el.setAttribute('aria-label','화자');
 for(const [key,title] of [['*','모든 화자'],['','지정 없음'],['A','화자 A'],['B','화자 B'],['AB','함께 · 코러스']])if(all||key!=='*')el.append(new Option(title,key));
 el.value=v;box.append(el);return el;
}
function previewStudio(raw,back,policy={expected:doc.rows.length},recover=null){
 try{validateLyricEdit(doc,delta,raw,delta,lengthMs,policy)}
 catch(e){return toast(e.message)}
 const origin=lyricSession();
 if(raw===doc.raw)return toast('변경된 내용이 없습니다.');
 comparison({raw:doc.raw,delta},{raw,delta},()=>{
  if(!sameLyrics(origin)){
   if(recover)return recover();
   return toast('곡 또는 가사가 바뀌었습니다. 다시 선택해 주세요.')
  }
  back();
 },()=>{
  if(!checkLyricSession(origin))return;
  if(setEdit(raw,delta,policy)){openEditor();toast('변경을 저장했습니다. 취소로 되돌릴 수 있습니다.')}
 });
}
function rangePanel(i=currentRow(),voice='*',draft=null){
 const session=lyricSession(),box=sheet('구간별 일괄 보정','range');
 box.append(node('p','','시작 줄과 끝 줄을 포함합니다. 단어 시각과 자막 종료 시각도 함께 이동합니다.'));
 const row=group(box),a=studioField(row,'시작 줄',i+1,'number'),b=studioField(row,'끝 줄',doc.rows.length,'number');
 const filter=voicePicker(group(box),voice,true),ms=studioField(box,'이동량 (ms) · 음수는 앞으로',100,'number');
 const info=node('p','tiny');box.append(info);
 function refresh(){
  const r=doc.rows[+a.value-1],s=doc.rows[+b.value-1];
  info.textContent=r&&s?lineText(r.text)+'  →  '+lineText(s.text):'줄 번호를 확인하세요.';
 }
 if(draft){a.value=draft.first;b.value=draft.last;ms.value=draft.ms}
 a.oninput=b.oninput=refresh;refresh();
 const g=group(box);
 for(const n of [-100,-10,10,100])g.append(btn(signed(n),()=>ms.value=+ms.value+n));
 group(box).append(btn('검수 도구',studioPanel),btn('보정 미리보기',()=>{
  const draft={first:a.value,last:b.value,ms:ms.value,voice:filter.value,label:filter.selectedOptions[0]?.textContent||'지정 없음'};
  if(!checkLyricSession(session))return;
  const recover=()=>{
   const panel=sheet('이전 구간 보정 입력','rangeCopy'),copy=node('textarea');
   panel.append(node('p','','가사가 바뀌어 보정을 적용하지 않았습니다. 이전 입력을 복사하거나 최신 가사에서 범위를 다시 선택하세요.'));
   copy.readOnly=true;copy.setAttribute('aria-label','이전 구간과 이동량');
   copy.value=draft.first+'~'+draft.last+'번째 줄 · '+draft.label+' · '+draft.ms+' ms';
   panel.append(copy);
   if(doc.rows.length)action(panel,'다시 선택','list',()=>rangePanel(0,draft.voice));
   action(panel,'최신 가사 열기','pen',openEditor)
  };
  try{previewStudio(intervalChange(doc,+a.value-1,+b.value-1,+ms.value,draft.voice,delta,lengthMs),()=>rangePanel(i,draft.voice,draft),undefined,recover)}catch(e){toast(e.message)}
 },'check','accent'));
}
function studioStamp(accept,timeline=null){
 if(pendingStamp)return;
 const token=++stampSequence;
 pendingStamp={id,token,timeline,accept:ms=>accept(Math.round(ms))};
 send('stamp',{id,token});
}
function timelineCopy(state){
 const box=sheet('이전 타임라인 입력','timelineCopy');
 box.append(node('p','','연결 가사가 바뀌어 저장하지 않았습니다. 필요한 입력을 복사하고 새 가사를 확인하세요.'));
 state.fields.forEach((item,n)=>{
  box.append(node('h3','',layerNames[n]+' · '+item.start));
  const input=node('textarea');input.value=item.text;input.readOnly=true;box.append(input)
 });
 box.append(node('p','','종료 '+(state.end||'미지정')+' · 화자 '+(state.voice||'미지정')));
 action(box,'최신 가사 열기','pen',openEditor)
}
function timelinePanel(i=currentRow(),k=0,draft=null){
 if(!doc.rows[i])return toast('가사 줄을 다시 선택하세요.');
 const resolve=lyricAnchor(i),session=lyricSession(),box=sheet('트랙 타임라인','timeline',null,draft),r=doc.rows[i],reading=twoLineReading(),p=layersOf(r,reading),shift=doc.adjust+delta;
 if(doc.sub){
  if(blockIncompleteConversion(session,box))return;
  box.append(node('p','','자막을 단어 시간과 화자가 있는 LRC 편집본으로 변환합니다. 자막 서식은 유지되지 않습니다.'));
  action(box,'변환 미리보기','list',()=>{if(checkLyricSession(session))previewStudio(editableSubtitles(doc),studioPanel,{converted:true})});return;
 }
 lineChoice(box,i,n=>leave(()=>timelinePanel(n,k)));
 const rail=node('div','studioTracks'),low=Math.max(0,r.start-3500),high=low+10000;
 const nearby=[];let nextTime;
 for(let n=doc.rows.length-1;n>=0;n--){
  const row=doc.rows[n];
  if(doc.rows[n+1]?.start>row.start)nextTime=doc.rows[n+1].start;
  if(row.start<high&&(row.until??nextTime??row.start+2200)>low)nearby.push({v:{...row,nextTime},n,p:layersOf(row,reading)});
 }
 nearby.reverse();
 const voices=['A','B','AB'].filter(v=>nearby.some(x=>partOf(x.v.text)===v));
 const caption=node('div','studioScale');caption.append(node('span','',clock(low+shift,true)),node('span','',clock(high+shift,true)));box.append(caption);
 for(const [j,name] of [...layerNames,...voices].entries()){
  const row=node('div','studioLane'),lane=node('div','studioTrack');
  row.append(node('b','',name),lane);rail.append(row);
  const used=[];
  for(const x of nearby){
   const s=j<3?x.p[j]:partOf(x.v.text)===name?x.p[0]:'';
   if(!s)continue;
   if(!plain(s).trim())continue;
   const t=firstStamp(s,x.v.start),to=Math.min(high,x.v.until??x.v.nextTime??t+2200);
   if(t>=high||to<=low)continue;
   const b=btn(plain(s),()=>{
    if(!checkLyricSession(session))return;
    const target=j<3?j:0;
    if(x.n===i){seekDisplayTime(t+shift);switchTrack(target)}
    else leave(()=>{seekDisplayTime(t+shift);timelinePanel(x.n,target)})
   },null,x.n===i&&(j===k||j>=3)?'picked':'');
   let level=used.findIndex(end=>end<=t);
   if(level<0)level=used.length;
   used[level]=to;
   b.style.top=(3+34*level)+'px';b.setAttribute('aria-label',name+' '+clock(t+shift,true)+' '+plain(s));
   b.style.left=(Math.max(low,t)-low)/100+'%';b.style.width=Math.max(3,(to-Math.max(low,t))/100)+'%';lane.append(b);
  }
  if(used.length>1)row.style.height=(37+34*(used.length-1))+'px';
 }
 box.append(rail);
 const initial=p.map(s=>{
  const text=withoutSharedEnd(s,r.start,r.until);
  return {text,start:clock(firstStamp(text,r.start)+shift,true)}
 });
 const initialEnd=r.until?clock(r.until+shift,true):'',initialVoice=partOf(r.text);
 const state=draft||{fields:initial.map(x=>({...x})),voice:initialVoice,end:initialEnd};
 const tabs=group(box);
 layerNames.forEach((s,j)=>tabs.append(btn(s,()=>switchTrack(j),null,j===k?'on':'')));
 const value=studioField(box,layerNames[k]+' · 단어 시간 포함',state.fields[k].text);
 const g=group(box),stamp=studioField(g,'트랙 시작',state.fields[k].start),end=studioField(g,'이 줄 종료 (선택)',state.end);
 const controls=group(box),part=voicePicker(controls,state.voice);
 function capture(){
  state.fields[k]={text:value.value,start:stamp.value};
  state.voice=part.value;state.end=end.value
 }
 const changed=n=>state.fields[n].text!==initial[n].text||state.fields[n].start!==initial[n].start;
 function switchTrack(n){
  if(n===k)return;
  capture();
  if(!sameLyrics(session))return timelineCopy(state);
  timelinePanel(i,n,state)
 }
 function leave(next){
  capture();
  if(!state.fields.some((_,n)=>changed(n))&&state.end===initialEnd&&state.voice===initialVoice)return next();
  const select=box.querySelector('.linePicker');if(select)select.value=i;
  if(!sameLyrics(session))return timelineCopy(state);
  if(box.querySelector('.timelineDecision'))return;
  const panel=node('div','timelineDecision');
  panel.append(node('p','','저장하지 않은 타임라인 입력이 있습니다. 변경을 버리고 이동할까요?'));
  group(panel).append(btn('계속 편집',()=>panel.remove()),btn('변경 버리기',()=>{if(checkLyricSession(session))next()}));
  box.prepend(panel);box.scrollTop=0
 }
 state.active=k;state.input=stamp;
 const cancelTime=()=>{if(pendingStamp?.timeline===state&&pendingStamp.track===k)pendingStamp=null};
 stamp.addEventListener('input',cancelTime);
 function requestTime(){
  if(pendingStamp?.timeline===state)pendingStamp=null;
  const original=stamp.value;
  studioStamp(t=>{
   if(!sameLyrics(session)||!box.isConnected)return;
   const field=state.active===k?state.input:null;
   if((field?field.value:state.fields[k].start)!==original)return;
   state.fields[k].start=clock(t,true);
   if(field)field.value=state.fields[k].start
  },state);
  if(pendingStamp?.timeline===state)pendingStamp.track=k
 }
 controls.append(btn('현재 시각',requestTime,'clock'),btn('이동',()=>{const t=editTime(stamp.value);if(isFinite(t))seekDisplayTime(Math.max(0,t));else toast('올바른 시각을 입력하세요.')}));
 const step=group(box);for(const n of [-10,-1,1,10])step.append(btn(signed(n),()=>{const t=editTime(stamp.value);if(!isFinite(t))return toast('올바른 시각을 입력하세요.');if(t+n<shift)return toast('파일 시작 시각보다 앞설 수 없습니다.');cancelTime();stamp.value=clock(t+n,true)}));
 box.append(node('p','tiny','다른 화자와 겹치는 줄은 종료 시각을 입력하세요. 탭에서 수정한 내용을 함께 미리 봅니다. 종료 시각과 화자는 한 줄에 공통으로 적용됩니다.'));
 group(box).append(btn('검수 도구',()=>leave(studioPanel)),btn('변경 미리보기',()=>{
  capture();
  if(!sameLyrics(session))return timelineCopy(state);
  const changes=new Map();
  state.fields.forEach((f,n)=>{if(changed(n))changes.set(n,{value:f.text,at:editTime(f.start)-shift})});
  if(!changes.size)changes.set(k,{value:value.value,at:editTime(stamp.value)-shift});
  const [n,entry]=changes.entries().next().value;
  try{
   const raw=layerChange(doc,i,n,entry.value,entry.at,part.value,end.value?editTime(end.value)-shift:null,delta,lengthMs,reading,changes);
   previewStudio(raw,()=>timelinePanel(i,k,state),undefined,()=>timelineCopy(state))
  }catch(e){toast(e.message)}
 },'check','accent'));
 action(box,'이 화자만 구간 보정','locate',()=>leave(()=>withLyricAnchor(resolve,n=>rangePanel(n,part.value))));
}


let reviewState=null,compareState=null,extraPlaying=[];
function voiceIndices(rows,i,now){
 if(i<0)return [];
 // Timed LRC and subtitle rows share a prefix maximum for backwards seeks.
 const live=new Set(rows[i].others||[]);
 live.add(i);
 for(let k=i-1;k>=0&&rows[k].latestEnd>now;k--){
  if((rows[k].until??rows[k].end)>now)live.add(k);
 }
 return [...live].filter(k=>now<(rows[k].until??rows[k].end??Infinity)).sort((a,b)=>a-b);
}
function paintsAt(d,t){return voiceIndices(d.rows,activeIndex(d.rows,t),t)}
function paintReview(){
 const w=reviewState;if(!w||!w.el.isConnected)return;
 const ms=displayTime(time),now=sourceTime(ms),i=activeIndex(doc.rows,now);
 w.play.textContent=playing?'일시정지':'재생';w.clock.textContent=clock(ms,true);
 w.cursor.style.left=clamp(ms/w.total*100,0,100)+'%';
 const indices=voiceIndices(doc.rows,i,now),key=i+'-'+indices.join();
 if(w.key===key)return;w.key=key;
 w.el.replaceChildren(node('small','',lineText(doc.rows[(indices[0]??i)-1]?.text||'')),node('strong','',indices.map(k=>lineText(doc.rows[k].text)).join('\n')||'♪'),node('small','',lineText(doc.rows[i+1]?.text||'')));
}
function nearestReview(at){
 const t=sourceTime(at),active=paintsAt(doc,t);
 if(active.length)return active[active.length-1];
 const prev=activeIndex(doc.rows,t);
 if(prev<0)return 0;
 return doc.rows[prev+1]&&doc.rows[prev+1].start-t<t-doc.rows[prev].start?prev+1:prev;
}
function reviewPanel(showIssues=false,memo=reviewState?.note?.value??''){
 const box=sheet('실시간 싱크 검수','review'),key='review.'+id,marks=pref(key,[]),issues=inspectStudio(doc,delta,lengthMs,twoLineReading());
 const el=node('div','liveLyric'),header=node('div','reviewHeader'),stamp=node('b'),play=btn('',toggle),map=node('div','errorMap'),cursor=node('i');
 const total=lengthMs||Math.max(1,(doc.rows.at(-1)?.start||0)+delta+doc.adjust+2000);
 reviewState={el,play,clock:stamp,total,cursor,showIssues};header.append(node('span','','재생 위치'),stamp);
 box.append(header,el);
 const legend=node('div','studioScale');legend.append(node('span','','●  확인 필요 '+issues.length),node('span','','◆  직접 표시 '+marks.length));box.append(legend,map);
 function point(at,custom=false){
  if(at==null)return;
  const b=btn('',()=>seekDisplayTime(at),null,custom?'manual':'auto');
  b.setAttribute('aria-label',(custom?'직접 표시 ':'확인 필요 ')+clock(at,true));b.style.left=clamp(at/total*100,0,100)+'%';map.append(b);
 }
 const occupied=new Set();
 for(const item of issues)if(item.at!=null){const bucket=Math.round(item.at/total*350);if(!occupied.has(bucket)){point(item.at);occupied.add(bucket)}}
 for(const m of marks)point(m.at,true);
 map.append(cursor);map.onclick=e=>{if(e.target===map)seekDisplayTime(e.offsetX/map.clientWidth*total)};
 group(box).append(btn('−2초',()=>seek(time-2000)),play,btn('+2초',()=>seek(time+2000)));
 const note=studioField(box,'메모 (선택)','');note.maxLength=180;reviewState.note=note;note.value=memo;note.placeholder='예) 발음이 조금 늦음';
 const mark=btn('지금 위치 표시',()=>{
  if(marks.length>=500)return toast('이 곡의 표시가 500개입니다. 필요 없는 표시를 지워 주세요.');
  const input=note.value,message=input.trim();
  studioStamp(ms=>{
   const latest=pref(key,[]),current=reviewState;
   if(!current||latest.length>=500)return toast('표시를 추가할 수 없습니다. 다시 확인하세요.');
   const at=clamp(ms,0,current.total),memo=current.note.value;
   if(store(key,[...latest,{at,note:message}].sort((a,b)=>a.at-b.at))){pulse(true);reviewPanel(false,memo===input?'':memo)}
  });
 },'locate','accent');mark.id='flagMoment';
 group(box).append(mark,btn('검수 도구',studioPanel));
 group(box).append(btn('내 표시 '+marks.length,()=>reviewPanel(false),null,showIssues?'':'on'),btn('완성도 검사 '+issues.length,()=>reviewPanel(true),null,showIssues?'on':''));
 const items=showIssues?issues:marks;
 if(!items.length)box.append(node('p','tiny',showIssues?'검사한 항목에서 문제가 발견되지 않았습니다.':'재생 중 위치를 표시하면 여기에 저장됩니다.'));
 pageActions(box,items,item=>{
  const row=node('div','reviewItem'),at=item.at,i=showIssues?item.i:nearestReview(at);
  const sourceHelp=()=>toast('원본 TTML에서 해당 문단의 시간을 수정한 뒤 다시 연결하세요.');
  const go=btn('',()=>{if(item.sourceOnly)sourceHelp();else if(at==null)rawEditor(item.src);else seekDisplayTime(at)});
  go.append(desc(at==null?'시간 미지정':clock(at,true),item.msg||item.note||lineText(doc.rows[i]?.text||'')||'표시한 구간'));row.append(go);
  if(item.sourceOnly)row.append(btn('원본 안내',sourceHelp));
  else row.append(iconBtn('pen','줄 편집',()=>i<0||!doc.rows.length?rawEditor(item.src):timelinePanel(i)));
  if(!showIssues)row.append(iconBtn('trash','표시 삭제',()=>{if(store(key,marks.filter(m=>m!==item)))reviewPanel(false)}));
  box.append(row);
 });
 paintReview();
}
function comparePanel(state=null){
 const box=sheet('가사 파일 비교','fileDiff'),files=state||{id,slots:[{name:'현재 편집본',d:doc,offset:delta},null]};
 compareState=files;
 box.append(node('p','tiny','현재 가사와 다른 파일을 비교하거나, 두 파일을 직접 선택하세요. 연결된 가사는 유지됩니다.'));
 files.slots.forEach((item,k)=>action(box,(k?'B':'A')+'  ·  '+(item?.name||'가사 파일 선택'),'folder',()=>{files.target=k;send('compareLyrics',{id})}));
 const [a,b]=files.slots;
 group(box).append(btn('검수 도구',studioPanel),btn('다시 선택',()=>comparePanel()));
 if(!b)return;
 const raw=f=>({raw:f.d.raw,delta:f.offset});
 action(box,'원문 차이 전체 보기','list',()=>comparison(raw(a),raw(b),()=>comparePanel(files)));
 const pairs=[],entry=(f,i)=>{const r=f.d.rows[i];if(!r)return null;return {text:r.text,visible:rowText(r),at:r.start+f.offset+f.d.adjust,end:r.end==null?null:r.end+f.offset+f.d.adjust}};
 const display=x=>x?clock(x.at,true)+'  '+x.visible:'줄 없음';
 let i=0,j=0;
 while(i<a.d.rows.length||j<b.d.rows.length){
  let x=entry(a,i),y=entry(b,j);
  if(x&&y&&x.visible!==y.visible){
   if(entry(a,i+1)?.visible===y.visible)y=null;
   else if(entry(b,j+1)?.visible===x.visible)x=null;
  }
  if(x)i++;if(y)j++;
  if(!x||!y||x.at!==y.at||x.text!==y.text||x.end!==y.end)pairs.push([x,y]);
 }
 box.append(node('p','',pairs.length+'개 차이 · 각 줄을 눌러 시각 확인'));
 if(!a.d.rows.length||!b.d.rows.length)box.append(node('p','','시간이 없는 파일은 원문 차이에서 확인하세요.'));
 pageActions(box,pairs,([x,y])=>{
  const row=node('div','diffBlock');
  row.append(node('b','',x&&y?signed(y.at-x.at)+(x.text!==y.text?' · 가사 또는 단어 시각 변경':'')+(x.end!==y.end?' · 종료 변경':''):x?'삭제':'추가'));
  for(const [k,item] of [x,y].entries())if(item)row.append(btn(display(item),()=>seekDisplayTime(item.at),null,k?'newLine':'oldLine'));
  box.append(row);
 });
}
function comparisonFile(m){
 if(sheetType!=='fileDiff'||m.id!==id||compareState?.id!==id||compareState.target==null)return;
 compareState.slots[compareState.target]={d:parseLyrics(m.text),offset:0,name:m.name||'가사 파일'};
 compareState.target=null;comparePanel(compareState);
}
function nameRevision(){
 const box=sheet('이름을 붙여 보관','history'),name=studioField(box,'버전 이름','');
 name.maxLength=60;name.placeholder='예) 발음 검수 완료';
 box.append(node('p','','현재 가사와 전체 보정값을 함께 보관합니다. 곡마다 12개까지 저장할 수 있습니다.'));
 group(box).append(btn('목록',revisions),btn('버전 저장',()=>{
  if(!name.value.trim())return toast('이름을 입력하세요.');
  send('versionSave',{id,name:name.value.trim(),raw:doc.raw,delta});
 },'save','accent'));
}
function studioPanel(){
 const box=sheet('싱크 검수 도구','studio');
 const card=node('div','reviewCard'),issues=inspectStudio(doc,delta,lengthMs,twoLineReading());
 card.append(node('small','','가사 '+doc.rows.length+'줄  ·  내 표시 '+pref('review.'+id,[]).length+'개'),node('strong','',issues.length?'확인할 항목 '+issues.length+'개':'검사 항목 이상 없음'));
 group(card).append(btn('실시간 검수',()=>reviewPanel(),'play','accent'),btn('오류 지도',()=>reviewPanel(true),'locate'));
 box.append(card);
 if(doc.rows.length){
  box.append(node('h3','','시간과 화자'));
  action(box,'원문 · 발음 · 번역 타임라인','list',()=>timelinePanel());
  action(box,'구간별 일괄 보정','clock',()=>rangePanel());
  action(box,'밀리초 파형 편집','locate',()=>waveform());
 }
 box.append(node('h3','','파일과 버전'));
 action(box,'두 가사 파일 비교','folder',()=>comparePanel());
 action(box,'이름 붙인 버전 · 편집 이력','undo',revisions);
 if(doc.rows.length)action(box,'LRC · TTML · 자막 내보내기','save',formats);
 action(box,'싱크 편집으로 돌아가기','left',openEditor);
}

