'use strict';
const resultKinds={all:'전체',song:'곡',album:'앨범',artist:'아티스트',list:'목록'};
let resultKind='all',searchListReturn=null;
function globalResults(ordered,songs,term){
 const album=new Map(),artist=new Map();
 const matches=s=>detailLayout()?artistMatches(s||'',term):normalizeTerm(s||'').includes(term);
 for(const t of ordered){
  if(t.album&&matches(t.album)){
   const k=albumKey(t);if(!album.has(k))album.set(k,[]);
   album.get(k).push(t)
  }
  if(t.artist){
   if(!artist.has(t.artist))artist.set(t.artist,{items:[],match:matches(t.artist)});
   const g=artist.get(t.artist);g.items.push(t);g.match=g.match||matches(credited(t))
  }
 }
 const list=lists.filter(l=>matches(l.name)).map(l=>({name:l.name,list:l}));
 for(const r of rules)if(matches(r.name))list.push({name:r.name,rule:r});
 return {song:songs,album:[...album.values()],artist:[...artist.values()].filter(g=>g.match).map(g=>g.items),list}
}
function moveGroup(keys,selected,current,how){
 const moving=new Set(selected);moving.delete(current);
 const chosen=keys.filter(k=>moving.has(k));
 const rest=keys.filter(k=>!moving.has(k));
 if(how==='remove')return rest;
 if(how==='end')return rest.concat(chosen);
 if(how==='next'){
  const at=rest.indexOf(current)+1;
  return rest.slice(0,at).concat(chosen,rest.slice(at))
 }
 const next=keys.slice(),d=how==='up'?-1:1;
 for(let i=d<0?1:next.length-2;i>=0&&i<next.length;i-=d){
  if(moving.has(next[i])&&!moving.has(next[i+d]))[next[i+d],next[i]]=[next[i],next[i+d]]
 }
 return next
}
function commitOrder(next,notice){
 // A repeated key is a malformed reorder, not two valid registrations.
 if(new Set(next).size!==next.length||next.some(k=>!lookup(k)))return false;
 next=playbackKeys(next,id);
 if(next.length===queue.length&&next.every((k,i)=>k===queue[i]))return false;
 if(id&&!next.includes(id))return false;
 if(!shuffled)putQueue(next);
 else{
  rememberQueue();
  const pending=new Set(next);
  linear=linear.filter(k=>pending.delete(k)).concat([...pending]);
  queue=next;send('queue',{queue,linear,shuffled:true})
 }
 if(mode==='queue')drawQueue(true);
 if(displayEnabled('Undo')){
  const token=queueHistory.at(-1);
  queueMicrotask(()=>{if(token===queueHistory.at(-1))offerOrderUndo(notice)})
 }
 return true
}
// A queued registration may have its own linked lyrics. Move that entry.
function cannotEnqueue(t){return !t||!!t.missing||sameRecording(t.id,id)}
function queueInsertion(items,how){
 const current=recordingId(id),queued=new Map();
 for(const k of queue){
  const ref=recordingId(k),t=lookup(k);
  if(t&&!t.missing&&!queued.has(ref))queued.set(ref,k)
 }
 const newKeys=appendRecordings([],items.filter(t=>t&&!t.missing&&recordingId(t.id)!==current)
  .map(t=>queued.get(recordingId(t.id))||t.id));
 if(!newKeys.length)return null;
 // Bulk selection only appends new recordings. Replace an unavailable copy in place.
 if(how==='append'){
  const pending=new Map(newKeys.map(k=>[recordingId(k),k]));
  const next=queue.map(k=>{
   const ref=recordingId(k),replacement=pending.get(ref);
   pending.delete(ref);return replacement||k
  });
  return {next:next.concat([...pending.values()]),newKeys:[...pending.values()]}
 }
 const moved=new Set(newKeys.map(recordingId)),rest=queue.filter(k=>!moved.has(recordingId(k)));
 const at=how==='next'?rest.indexOf(id)+1:rest.length;
 return {next:rest.slice(0,at).concat(newKeys,rest.slice(at)),newKeys}
}
function moveRecording(t,end=false){
 const move=queueInsertion([t],end?'end':'next');
 const placed=queue.some(k=>recordingId(k)===recordingId(t.id));
 return !!move&&commitOrder(move.next,(end?'맨 끝에':'바로 다음에')+(placed?' 옮겼습니다':' 추가했습니다'))
}
function enqueueMatches(items,how){
 const move=queueInsertion(items.filter(visibleEntry),how);
 if(!move)return toast('추가할 수 있는 다른 곡이 없습니다.');
 const {next,newKeys}=move;
 if(!commitOrder(next))return toast('이미 해당 위치에 있습니다.');
 toast(newKeys.length+'곡을 '+(how==='next'?'다음에 재생합니다.':'대기열 끝에 놓았습니다.'))
}
function drawSearch(root,ordered,songs,term,top,limit){
 const results=globalResults(ordered,songs,term),filters=$('resultKinds');
 root.className='unified';$('scope').textContent='통합';$('query').setAttribute('aria-label','보관함 통합 검색');
 $('query').placeholder='곡, 앨범, 아티스트, 목록';
 $('bar').hidden=resultKind!=='song';filters.hidden=false;filters.replaceChildren();
 function select(kind){resultKind=kind;renderLibrary()}
 for(const [kind,title] of Object.entries(resultKinds)){
  const b=btn(title,()=>select(kind),null,resultKind===kind?'on':'');
  b.dataset.kind=kind;b.setAttribute('aria-pressed',kind===resultKind);
  if(kind!=='all')b.setAttribute('aria-label',title+' '+results[kind].length+'개');
  filters.append(b)
 }
 function result(kind,value){
  const songHit=kind==='song',listHit=kind==='list',t=songHit?value:listHit?null:value[0];
  const r=node('div','searchHit'+(songHit?' row':''));
  if(songHit){r.dataset.id=t.id;r.classList.toggle('current',sameRecording(t.id,id))}
  const pic=node('i');
  let name,sub,open,menu,items;
  if(listHit){
   const l=value.list,rule=value.rule;
   name=value.name;
   items=()=>l?listItems(l):ordered.filter(x=>matchesRule(x,rule));
   if(l)listPicture(pic,l);else{pic.className='smartIcon';pic.append(svg('list'))}
   sub=l?'플레이리스트 · '+items().length+'곡':'스마트 목록';
   open=()=>{
    const parent=snapshotShelf();
    if(l)openListPage(l,parent);
    else openRule(rule,parent)
   };
   menu=()=>l?listMenu(l):rulePanel(rule)
  }else{
   art(pic,t);
   if(songHit){
    name=t.title;sub=t.missing?'연결 필요 · '+t.artist:t.artist+' · '+t.album;
    open=()=>startTrack(t,songs);menu=()=>trackMenu(t);items=()=>[t]
   }else{
    name=t[kind];sub=(kind==='album'?t.artist+' · ':'')+value.length+'곡';
    open=()=>openDetail(t,kind);menu=()=>collectionMenu(t,kind);
    items=()=>kind==='album'?orderedAlbum(value.slice(),t):value
   }
  }
  const main=btn('',()=>{rememberTerm($('query').value);open()},null,'track');
  main.holdMenu=menu;main.append(pic,desc(name,sub));r.append(main);
  for(const [how,iconName,label] of [['next','insertNext','다음에 재생'],['end','appendEnd','대기열 끝에 추가']]){
   const b=iconBtn(iconName,name+' · '+label,()=>enqueueMatches(items(),how));
   b.dataset.enqueue=how;b.title=label;b.disabled=songHit&&cannotEnqueue(t);r.append(b)
  }
  r.append(iconBtn('more',name+' 더 보기',menu));return r
 }
 for(const [kind,entries] of Object.entries(results)){
  if(!entries.length||resultKind!=='all'&&resultKind!==kind)continue;
  const part=node('section','resultGroup'),head=node('h3'),grid=node('div','resultGrid');
  head.append(node('span','',kind==='list'?'재생목록':resultKinds[kind]),node('small','',String(entries.length)));
  if(resultKind==='all'&&entries.length>4)head.append(btn('모두 보기',()=>select(kind),'right'));
  part.dataset.section=kind;part.append(head,grid);root.append(part);
  let cursor=0;
  function page(){
   const end=resultKind==='all'?Math.min(4,entries.length):Math.min(entries.length,Math.max(limit,cursor+60));
   while(cursor<end)grid.append(result(kind,entries[cursor++]));
   if(resultKind!=='all'){
    root.dataset.limit=String(cursor);
    if(cursor<entries.length){
     const b=btn('더 보기 · '+cursor+' / '+entries.length,()=>{b.remove();page()},'down','action');part.append(b)
    }
   }
  }
  page()
 }
 if(!root.childElementCount)root.append(node('p','empty',term?'일치하는 '+(resultKind==='all'?'항목':resultKinds[resultKind])+'이 없습니다.':'표시할 항목이 없습니다.'));
 else{
  const legend=node('div','resultLegend');
  legend.append(svg('insertNext'),'다음에 재생',svg('appendEnd'),'끝에 추가',btn('대기열',openQueue,'playlist'));
  root.prepend(legend)
 }
 root.scrollTop=top
}

// Cache only the upcoming part. The current position changes on every tick.
let tailCache=null,activeOverlap=null;
function remainingTail(keys,current,library,fade,duration){
 if(tailCache&&tailCache.keys===keys&&tailCache.current===current&&tailCache.library===library&&tailCache.fade===fade&&tailCache.duration===duration)return tailCache;
 let ms=0,unknown=0,prev=duration,last=library.get(current),firstOverlap=0,first=true;
 for(let i=keys.indexOf(current)+1;i<keys.length;i++){
  const t=library.get(keys[i]);if(!t||t.missing)continue;
  const len=Math.max(0,Number(t.duration)||0);
  if(len<=0)unknown++;
  const same=!!last&&!!last.album&&last.album!=='기타 앨범'&&last.album===t.album&&credited(last)===credited(t);
  const overlap=mixSpan(fade/1000,prev,len,same);last=t;
  if(first)firstOverlap=overlap;
  ms+=Math.max(0,len)-overlap;prev=len;first=false
 }
 return tailCache={keys,current,library,fade,duration,ms,unknown,firstOverlap}
}
function durationLabel(ms){
 const seconds=Math.max(0,Math.ceil(ms/1000)),h=Math.floor(seconds/3600);
 return (h?h+':'+pad(Math.floor(seconds/60)%60):Math.floor(seconds/60))+':'+pad(seconds%60)
}
// Elapsed time counts completed seconds. Both countdowns keep the last
// second visible until playback reaches the end, including seek previews.
function trackRemaining(position){
 return Math.max(0,lengthMs-position);
}
function remainingLabel(position){
 return '−'+durationLabel(trackRemaining(position));
}
function queueEstimate(){
 if(!id)return '재생곡 없음';
 const timer=timerLeft>0?'취침까지 '+durationLabel(timerLeft):'';
 if(round||loopA>=0||repeat===2&&!sleepAfter)return timer||(round?'구간 연습 중':loopA>=0?'구간 반복 중':'한 곡 반복 중');
 if(autoContinue&&!sleepAfter)return timer||'자동 재생 켬';
 const rate=speed>0?speed:1,current=trackRemaining(seeking?previewPosition:time);
 const tail=sleepAfter?{ms:0,firstOverlap:0,unknown:0}:remainingTail(queue,id,byID,rate===1?(soundSettings.fade||0)*1000:0,lengthMs);
 // Once the next decoder starts, its clock includes elapsed overlap, even after a late seek.
 const total=activeOverlap!==null&&tail.firstOverlap>0?
  Math.max(current,tail.ms+tail.firstOverlap-activeOverlap):
  current+tail.ms+Math.max(0,tail.firstOverlap-current);
 const ms=total/rate;
 const missing=tail.unknown+(lengthMs>0?0:1);
 if(timer&&(repeat===1&&!sleepAfter||timerLeft<ms))return timer;
 if(!ms&&missing)return '길이 미상';
 return (sleepAfter?'곡 종료까지 ':repeat===1?'이번 회차 ':'약 ')+durationLabel(ms)+(missing?' 이상':' 남음')
}
function paintQueueTime(){
 const value=queueEstimate();
 for(const k of ['upTime','manageTime']){
  const e=$(k);if(e&&e.textContent!==value)e.textContent=value
 }
}
