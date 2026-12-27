'use strict';
// Keep virtual groups and exclusions separate from file metadata and playlist membership.
let libraryView={hidden:[],aliases:[],orders:[]},hiddenSongs=new Set(),artistNames=new Map();
function validLibraryView(v){
 const ids=a=>Array.isArray(a)&&a.every(k=>typeof k==='string'&&idFormat.test(k))&&new Set(a).size===a.length;
 const name=x=>typeof x==='string'&&!!x.trim()&&x.length<=250;
 return !!v&&ids(v.hidden)&&Array.isArray(v.aliases)&&v.aliases.every(a=>Array.isArray(a)&&a.length===2&&a.every(name))&&
  new Set(v.aliases.map(a=>normalizeTerm(a[0]))).size===v.aliases.length&&Array.isArray(v.orders)&&v.orders.every(r=>r&&typeof r.key==='string'&&r.key.length<2048&&ids(r.ids));
}
// Index the original names as well as the display label. The original
// favorite and order records remain intact when groups split again.
const aliasMembers=new Map();
function readLibraryView(){
 const v=pref('libraryView',null);
 libraryView=validLibraryView(v)?v:{hidden:[],aliases:[],orders:[]};
 hiddenSongs=new Set(libraryView.hidden);artistNames=new Map(libraryView.aliases.map(([a,b])=>[normalizeTerm(a),b]));
 aliasMembers.clear();
 for(const [original,label] of libraryView.aliases){
  const key=normalizeTerm(label);
  if(!aliasMembers.has(key))aliasMembers.set(key,new Set());
  aliasMembers.get(key).add(original);
 }
 shelfCache=null;
}
const inShelf=t=>!!t&&!t.sameAs&&!hiddenSongs.has(t.id);
function previousEntries(){
 const box=sheet('같은 파일의 이전 등록','organize');
 box.append(node('p','','같은 음원이 서로 다른 경로로 등록돼 보관함에는 한 번만 표시합니다. 이전 등록의 가사와 편집 이력은 유지됩니다. 항목을 눌러 그 버전으로 재생할 수 있습니다.'));
 pageActions(box,tracks.filter(t=>t.sameAs),t=>{
  const row=node('div','orderLine'),b=btn('',()=>startTrack(t,[t]),null,'libraryLine');
  b.append(desc(t.title,(t.file||t.artist)+(link(t)?' · 가사 있음':'')));
  row.append(b,iconBtn('more','이전 등록 관리',()=>trackMenu(t)));box.append(row);
 });
 action(box,'보관함 정리','left',organizer);
}
const credited=t=>t.credit??t.artist;
function applyCredit(t){
 t.credit=credited(t)||'';
 t.artist=artistNames.get(normalizeTerm(t.credit))||t.credit;
}
function changeLibraryView(change){
 const v={...libraryView,...change};
 if(!validLibraryView(v))return toast('보관함 설정 값을 확인하세요.');
 if(!store('libraryView',v))return false;
 readLibraryView();
 if(change.aliases){
  for(const t of tracks){applyCredit(t);indexTrack(t)}
  if(song)$('artist').textContent=song.artist;
  if(inside?.detail)inside=null;
 }
 renderLibrary(true);return true;
}
function hideSelection(items,hide=true,after=null){
 const targets=hide?libraryEntries(items):items;
 const keys=targets.filter(t=>!isDemo(t)&&(hide?inShelf(t):hiddenSongs.has(t.id))).map(t=>t.id);
 if(!keys.length)return toast('변경할 내 음악이 없습니다.');
 const perform=()=>{
  const next=new Set(hiddenSongs);
  for(const k of keys)hide?next.add(k):next.delete(k);
  if(!changeLibraryView({hidden:[...next]}))return;
  if(autoContinue&&hide)send("continuation");
  if(after)after();else closeSheet();
  toast(keys.length+(hide?'곡을 제외했습니다. 보관함 정리에서 복원할 수 있습니다.':'곡을 복원했습니다.'));
 };
 if(hide)confirmSheet(keys.length+'곡을 보관함에서 제외할까요? 원본 파일과 편집본, 목록은 유지되며 기존 대기열은 계속 재생됩니다.',perform);
 else perform();
}
function hiddenPanel(){
 const items=tracks.filter(t=>hiddenSongs.has(t.id)),box=sheet('제외한 곡 · '+items.length,'organize'),filter=studioField(box,'제목 · 아티스트 · 파일명','','search'),rows=node('div');
 const controls=group(box);controls.append(btn('보관함 정리',organizer));
 if(items.length)controls.append(btn('모두 복원',()=>hideSelection(items,false,hiddenPanel),'undo','accent'));
 box.append(rows);
 filter.oninput=()=>{
  rows.replaceChildren();
  const result=items.filter(t=>trackMatches(t,normalizeTerm(filter.value)));
  if(!result.length)rows.append(node('p','','조건에 맞는 제외 곡이 없습니다.'));
  pageActions(rows,result,t=>libraryRow(rows,t.title,t.artist+' · '+(t.file||t.album),()=>hideSelection([t],false,hiddenPanel),'복원'));
 };filter.oninput();
}
function libraryRow(box,title,detail,click,tail=''){
 const b=btn('',click,null,'libraryLine');b.append(desc(title,detail));
 if(tail)b.append(node('em','',tail));box.append(b);return b;
}
function keyForOrder(t,artist=t.artist){return JSON.stringify([isDemo(t),t.album,artist])}
function albumOrderKeys(t){
 const names=isDemo(t)?null:aliasMembers.get(normalizeTerm(t.artist));
 return [keyForOrder(t),...Array.from(names||[],name=>keyForOrder(t,name))];
}
function orderedAlbum(items,t){
 if(!t||!libraryView.orders.length)return items;
 const keys=albumOrderKeys(t),plans=new Map(libraryView.orders.map(r=>[r.key,r.ids]));
 if(plans.get(keys[0])?.length===0)return items;
 const rank=new Map();
 for(const key of keys)for(const k of plans.get(key)||[])if(!rank.has(k))rank.set(k,rank.size);
 if(!rank.size)return items;
 return items.slice().sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity));
}
function arrangeAlbum(t){
 const items=orderedAlbum(sortLibrary(detailTracks(t,'album'),prefs.sort),t),key=keyForOrder(t),box=sheet('앨범 순서 · '+items.length+'곡','organize');
 box.append(node('p','',t.album+' · '+t.artist+'\n곡 번호를 직접 입력하거나 위아래 버튼으로 순서를 정하세요.'));
 const controls=group(box),rows=node('div');
 const commit=reset=>{
  const names=new Set(items.map(credited)),single=names.size===1;
  const identity=single?keyForOrder(t,credited(items[0])):key;
  const orders=libraryView.orders.filter(x=>x.key!==key&&x.key!==identity);
  if(!reset)orders.push({key:identity,ids:items.map(t=>t.id)});
  else if(!single&&albumOrderKeys(t).length>1)orders.push({key,ids:[]});
  if(changeLibraryView({orders})){closeSheet();toast(reset?'기본 정렬로 돌아갔습니다.':'앨범 재생 순서를 저장했습니다.')}
 };
 controls.append(btn('기본 정렬',()=>commit(true)),btn('순서 저장',()=>commit(false),'check','accent'));
 group(box).append(btn('파일명 순',()=>{sortLibrary(items,8);paintRows()}),btn('앨범 표지',()=>coverPanel(items),'folder'));
 box.append(rows);
 function paintRows(){
  const top=box.scrollTop;rows.replaceChildren();
  function move(i,to){
   if(!Number.isInteger(to)||to<0||to>=items.length)return toast('목록 안의 번호를 입력하세요.');
   items.splice(to,0,items.splice(i,1)[0]);paintRows();
  }
  items.forEach((t,i)=>{
   const line=node('div','orderLine'),number=node('input');
   number.type='number';number.min=1;number.max=items.length;number.value=i+1;number.setAttribute('aria-label',t.title+' 순서');
   number.onchange=()=>{const n=Number(number.value)-1;number.value=i+1;if(n!==i)move(i,n)};
   const up=btn('↑',()=>move(i,i-1)),down=btn('↓',()=>move(i,i+1));up.disabled=!i;down.disabled=i===items.length-1;
   up.setAttribute('aria-label',t.title+' 위로');down.setAttribute('aria-label',t.title+' 아래로');
   line.append(number,desc(t.title,t.file||t.artist),up,down);rows.append(line);
  });box.scrollTop=top;
 }
 paintRows();
}
function aliasPanel(){
 const box=sheet('아티스트 별칭 통합','organize'),names=new Map(),chosen=new Set();
 for(const t of tracks)if(!isDemo(t)&&credited(t))names.set(credited(t),(names.get(credited(t))||0)+1);
 const target=studioField(box,'함께 표시할 이름','');target.maxLength=250;
 box.append(node('p','tiny','아래에서 통합할 표기를 선택하세요. 원래 이름으로도 검색할 수 있습니다.'));
 const search=studioField(box,'원래 이름 검색','','search'),picks=node('div','artistPicks');
 const save=btn('선택한 이름 통합',()=>{
  const name=target.value.trim();if(!name||!chosen.size)return toast('표시 이름과 원래 이름을 선택하세요.');
  const aliases=libraryView.aliases.filter(([v])=>!chosen.has(normalizeTerm(v)));
  const original=new Map();
  for(const raw of names.keys())if(raw!==name)original.set(normalizeTerm(raw),raw);
  for(const key of chosen)if(original.has(key))aliases.push([original.get(key),name]);
  if(changeLibraryView({aliases})){aliasPanel();toast('아티스트 표기를 통합했습니다.')}
 },'check','accent');
 group(box).append(btn('보관함 정리',organizer),save);box.append(picks);
 const entries=[...names].sort((a,b)=>collator.compare(a[0],b[0]));
 search.oninput=()=>{
  picks.replaceChildren();
  pageActions(picks,entries.filter(([name])=>normalizeTerm(name).includes(normalizeTerm(search.value))),([name,count])=>{
   const key=normalizeTerm(name);
   const b=btn(name+' · '+count,()=>{
    if(chosen.has(key))chosen.delete(key);else{chosen.add(key);if(!target.value)target.value=name}
    for(const el of picks.children)if(el.dataset.key===key)el.setAttribute('aria-pressed',chosen.has(key));
   });b.dataset.key=key;b.setAttribute('aria-pressed',chosen.has(key));picks.append(b);
  });
  if(!picks.children.length)picks.append(node('p','','일치하는 아티스트가 없습니다.'));
 };search.oninput();
 box.append(node('h3','','현재 별칭 · '+libraryView.aliases.length));
 for(const [raw,name] of libraryView.aliases)libraryRow(box,raw,name,()=>{
  if(changeLibraryView({aliases:libraryView.aliases.filter(x=>x[0]!==raw)}))aliasPanel();
 },'해제');
}
function formatOf(t){return (t.file||'').match(/\.([a-z0-9]{1,8})$/i)?.[1].toLowerCase()||''}
function fileStem(t){return (t.file||'').split(/[\\/]/).pop().replace(/\.[a-z0-9]{1,8}$/i,'').trim()}
function gapsFor(t,lyrics=!!lyricVersion(t)){
 const missing=[];
 if(!t.title?.trim()||!t.edited&&normalizeTerm(t.title)===normalizeTerm(fileStem(t)))missing.push('제목 확인');
 if(!t.artist?.trim()||t.artist==='알 수 없는 아티스트')missing.push('아티스트');
 if(!t.album?.trim()||t.album==='기타 앨범')missing.push('앨범');
 if(!t.cover&&!isDemo(t))missing.push('표지');
 if(!lyrics)missing.push('가사');
 if(t.missing)missing.push(t.temporary?'읽기 권한 필요':'연결 끊김');
 return missing;
}
function coveragePanel(items){
 const box=sheet('누락 정보 검사','organize'),report=items.map(t=>({t,g:gapsFor(t)})).filter(r=>r.g.length);
 const tabs=node('div','artistPicks'),rows=node('div'),manage=group(box);
 let subset=[];
 const edit=btn('곡 정보 변경',()=>batchInfoPanel(subset)),cover=btn('표지 적용',()=>coverPanel(subset));
 manage.append(edit,cover);box.append(node('p','tiny','제목이 파일명과 같으면 확인 후보로 표시합니다. 곡을 눌러 개별 수정할 수 있습니다.'),tabs,rows);
 for(const kind of ['전체','제목 확인','아티스트','앨범','표지','가사','연결 끊김','읽기 권한 필요']){
  const result=kind==='전체'?report:report.filter(r=>r.g.includes(kind));
  const b=btn(kind+' '+result.length,()=>{
   for(const el of tabs.children)el.setAttribute('aria-pressed',el===b);
   subset=result.map(x=>x.t);rows.replaceChildren();edit.disabled=cover.disabled=!subset.length;
   if(!subset.length)rows.append(node('p','','해당하는 곡이 없습니다.'));
   pageActions(rows,result,({t,g})=>libraryRow(rows,t.title,g.join(' · '),()=>trackMenu(t),'수정'));
  });tabs.append(b);
 }
 tabs.firstChild.click();
}
function similarGroups(items){
 const buckets=new Map(),result=[];
 const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]+/gu,'');
 for(const t of items){
  if(!(t.duration>0)||t.missing||!norm(t.title))continue;
  const key=JSON.stringify([norm(t.title),norm(t.artist)]);
  if(!buckets.has(key))buckets.set(key,[]);
  buckets.get(key).push(t);
 }
 for(const bucket of buckets.values()){
  bucket.sort((a,b)=>a.duration-b.duration);
  let run=[];
  for(const t of bucket){
   if(run.length&&t.duration-run[0].duration>2000){if(run.length>1)result.push(run);run=[]}
   run.push(t);
  }
  if(run.length>1)result.push(run);
 }
 return result;
}
function duplicatePanel(exact=null){
 const items=tracks.filter(t=>!isDemo(t)&&inShelf(t)),groups=exact?exact.groups.map(ids=>ids.map(lookup).filter(inShelf)).filter(g=>g.length>1):similarGroups(items);
 const box=sheet(exact?'파일 내용 일치':'중복 곡 찾기','organize');
 group(box).append(btn('유사 곡',()=>duplicatePanel(),null,exact?'':'on'),btn('파일 내용 비교',()=>send('duplicates'),'search',exact?'on':''));
 box.append(node('p','',groups.length+'묶음 · '+(exact?'파일 전체가 같은 곡입니다.'+(exact.failed?' 읽기 실패 '+exact.failed+'개':''):'제목과 아티스트 표기가 같고 길이 차이가 2초 이내입니다. 다른 녹음일 수 있으니 확인해 주세요.')));
 if(!groups.length)box.append(node('p','','중복 후보가 없습니다.'));
 pageActions(box,groups,grouped=>{
  const card=node('div','duplicateCard');box.append(card);
  card.append(node('h3','',titleOf(grouped[0])));
  for(const t of grouped){
   const detail=[short(t.duration),formatOf(t).toUpperCase(),t.bytes>0?(t.bytes/1048576).toFixed(1)+' MB':'',link(t)?'가사':'',likedRecording(t.id)?'좋아요':''].filter(Boolean).join(' · ');
   libraryRow(card,t.file||t.title,detail+(t.folder?'\n폴더  '+t.folder:''),()=>trackMenu(t),'상세');
  }
  action(card,'남길 곡 선택','check',()=>{
   const menu=sheet('남길 곡 한 개 선택','organize');
   menu.append(node('p','','선택한 곡을 제외한 나머지 후보를 숨깁니다. 제외한 곡에서 다시 복원할 수 있습니다.'));
   for(const t of grouped)libraryRow(menu,t.file||t.title,t.folder||t.album,()=>hideSelection(grouped.filter(x=>x!==t),true,()=>duplicatePanel(exact)),'유지');
  });
 });
 action(box,'보관함 정리','left',organizer);
}

const metaLabels={title:'제목',artist:'아티스트',album:'앨범'};
function metaPatch(t,patch){
 const set={},before={};
 for(const key of Object.keys(metaLabels)){
  const val=patch[key]?.trim(),old=key==='artist'?credited(t):t[key];
  if(!val||val===old)continue;
  if(val.length>250||val.includes('\0'))throw Error('항목마다 250자 이내로 입력하세요.');
  set[key]=val;before[key]=old;
 }
 return Object.keys(set).length?{id:t.id,before,set}:null;
}
function parseFilename(t,mode,strip){
 let name=fileStem(t);if(!name)return null;
 if(strip)name=name.replace(/^(?:\d{1,2}[-.])?\d{1,3}(?:[.)_-]\s*|\s+-?\s*)/,'').trim();
 if(!name)return null;
 if(mode==='title')return {title:name};
 const fields=mode.split(','),parts=name.split(/\s+[-–—]\s+/);
 if(parts.length<fields.length||parts.some(p=>!p.trim()))return null;
 if(fields[0]==='title')parts.splice(0,parts.length-1,parts.slice(0,-1).join(' - '));
 const result={};
 fields.forEach((k,i)=>result[k]=(i===fields.length-1?parts.slice(i).join(' - '):parts[i]).trim());
 return result;
}
function fieldChoice(box,label,choices,value){
 const wrap=node('label','studioField',label),el=node('select');el.setAttribute('aria-label',label);
 for(const [k,name] of choices)el.append(new Option(name,k));
 el.value=value;wrap.append(el);box.append(wrap);return el;
}
function batchInfoPanel(items,extract=false){
 const box=sheet(extract?'파일명에서 곡 정보 추출':'여러 곡 정보 편집','organize',items.map(t=>t.id));
 if(!items.length)return;
 box.append(node('p','tiny',items.length+'곡 · 원본 파일은 유지됩니다. 바뀔 항목을 확인하고 적용하세요.'));
 const fields={};let mode,strip;
 if(extract){
  mode=fieldChoice(box,'파일명 형식',[['artist,title','아티스트 - 제목'],['title,artist','제목 - 아티스트'],['artist,album,title','아티스트 - 앨범 - 제목'],['title','제목만']],'artist,title');
  strip=fieldChoice(box,'앞쪽 트랙 번호',[['1','번호 제외'],['0','그대로 사용']],'1');
 }else{
  box.append(node('p','tiny','빈칸은 기존 값을 유지합니다. 제목에 {번호}와 {제목}을 사용할 수 있습니다.'));
  for(const k of ['artist','album','title']){
   const f=studioField(box,metaLabels[k],'');f.maxLength=250;f.placeholder=k==='title'?'{번호}  {제목}':'변경 없음';fields[k]=f;
  }
 }
 const count=node('b','changeCount'),rows=node('div'),ignored=new Set(),bar=group(box);
 let changes=[],delay;
 const apply=btn('변경 적용',()=>{
  refresh();const chosen=changes.filter(c=>!ignored.has(c.id));
  if(!chosen.length)return;
  const text=JSON.stringify(chosen);
  if(chosen.length>10000||text.length>12000000)return toast('곡 수를 줄여서 나누어 적용해 주세요.');
  confirmSheet(chosen.length+'곡의 표시 정보를 변경할까요? 기존에 직접 수정한 항목도 선택한 값으로 바뀝니다.',()=>send('bulkInfo',{changes:chosen}));
 },'check','accent');
 bar.append(count,apply);box.append(rows);
 function update(){
  const n=changes.filter(c=>!ignored.has(c.id)).length;
  count.textContent=n+'곡 변경 · '+(items.length-n)+'곡 유지';apply.disabled=!n;
 }
 function refresh(){
  clearTimeout(delay);rows.replaceChildren();changes=[];let failures=0;
  try{
   items.forEach((t,i)=>{
    const patch=extract?parseFilename(t,mode.value,strip.value==='1'):{
     artist:fields.artist.value,album:fields.album.value,
     title:fields.title.value.replace(/\{(번호|제목)\}/g,(_,k)=>k==='제목'?t.title:String(i+1).padStart(2,'0'))
    };
    if(!patch){failures++;return}
    const change=metaPatch(t,patch);if(change)changes.push(change);
   });
  }catch(e){rows.append(node('p','',e.message));changes=[];update();return}
  update();
  if(failures)rows.append(node('p','tiny','형식이 맞지 않는 '+failures+'곡을 건너뜁니다.'));
  if(!changes.length)rows.append(node('p','','변경할 항목이 없습니다.'));
  pageActions(rows,changes,c=>{
   const t=lookup(c.id),line=node('label','patchLine'),check=node('input'),info=node('div');
   check.type='checkbox';check.checked=!ignored.has(c.id);check.onchange=()=>{if(check.checked)ignored.delete(c.id);else ignored.add(c.id);update()};
   info.append(node('b','',t?.file||t?.title||''));
   for(const k of Object.keys(c.set))info.append(node('small','',metaLabels[k]+'  ·  '+c.before[k]),node('span','','→ '+c.set[k]));
   line.append(check,info);rows.append(line);
  });
 }
 for(const el of Object.values(fields))el.oninput=()=>{clearTimeout(delay);apply.disabled=true;delay=setTimeout(refresh,140)};
 if(extract)mode.onchange=strip.onchange=refresh;
 refresh();
}
function coverPanel(items){
 const box=sheet('표지 일괄 적용','organize',items.map(t=>t.id));
 const custom=items.filter(t=>t.custom),ids=items.map(t=>t.id);
 box.append(node('p','',items.length+'곡에 같은 사진을 적용합니다. 이 중 '+custom.length+'곡에는 이미 직접 지정한 표지가 있습니다.'));
 box.append(node('p','tiny','한 번에 최대 500곡 · 사진 16MB 이하 · 직접 지정한 표지 총 96MB 이내. 원본 음원의 표지는 그대로 유지됩니다.'));
 const sendCover=(keys,reset)=>confirmSheet(keys.length+'곡의 표지를 '+(reset?'기본 표지로 되돌릴까요?':'교체할까요? 사진을 선택하면 기존에 지정한 표지도 교체됩니다.'),()=>send('bulkCover',{ids:keys,reset}));
 const choose=action(box,'사진 선택 · '+items.length+'곡','folder',()=>sendCover(ids,false));
 choose.disabled=!ids.length||ids.length>500;
 if(custom.length&&custom.length<items.length){
  const untouched=items.filter(t=>!t.custom).map(t=>t.id);
  action(box,'직접 지정한 표지 유지 · 나머지 '+untouched.length+'곡만 변경','folder',()=>sendCover(untouched,false)).disabled=untouched.length>500;
 }
 if(custom.length)action(box,'기본 표지로 되돌리기 · '+custom.length+'곡','undo',()=>sendCover(custom.map(t=>t.id),true)).disabled=custom.length>500;
 pageActions(box,items,t=>{const row=node('div','orderLine'),pic=node('i');art(pic,t);row.append(pic,desc(t.title,t.album));box.append(row)});
}
function matchesAdvanced(t,f){
 for(const k of ['title','artist','album','folder','file']){
  if(!f[k])continue;
  const value=(t[k]||'')+(k==='artist'?' '+credited(t):'');
  if(!normalizeTerm(value).includes(normalizeTerm(f[k])))return false;
 }
 if(f.ext&&formatOf(t)!==f.ext)return false;
 if(f.min!==''&&f.min!=null&&!(t.duration>=Number(f.min)*1000))return false;
 if(f.max!==''&&f.max!=null&&!(t.duration<=Number(f.max)*1000))return false;
 if(f.star&&(recordingLabels(t.id)?.rating||0)<Number(f.star))return false;
 if(f.tag&& !splitTags(f.tag).every(tag=>(recordingLabels(t.id)?.tags||[]).some(x=>normalizeTerm(x)===normalizeTerm(tag))))return false;
 if(f.lyrics&&!!lyricVersion(t)!==(f.lyrics==='yes'))return false;
 if(f.cover&&!!(t.cover||isDemo(t))!==(f.cover==='yes'))return false;
 if(f.status==='lost'&&!t.missing||f.status==='ok'&&t.missing||f.status==='liked'&&!likedRecording(t.id)||f.status==='edited'&&!t.edited)return false;
 return true;
}
function advancedPanel(initial={}){
 const box=sheet('상세 검색','organize'),fields={},area=node('div','advancedGrid');
 const bar=group(box),apply=btn('결과 보기',()=>{
  const f=read();if(+f.min<0||+f.max<0||f.max!==''&&+f.min>+f.max)return toast('재생 길이 범위를 확인하세요.');
  const parent=inside?.advanced?inside.parent:snapshotShelf(),originTab=musicDestination();
  closeSheet();chooseView('library');tab=4;inside={name:'상세 검색',advanced:f,parent,originTab};$('query').value='';$('searchbox').hidden=true;renderLibrary();
 },'search','accent');
 bar.append(btn('초기화',()=>advancedPanel()),apply);
 box.append(node('p','tiny','현재 보관함에서 입력한 조건을 모두 만족하는 곡을 찾습니다.'),area);
 for(const [k,title] of [['title','제목'],['artist','아티스트 · 별칭'],['album','앨범'],['folder','폴더'],['file','파일명'],['tag','태그 (쉼표로 구분)'],['min','최소 길이 (초)'],['max','최대 길이 (초)']]){
  const el=studioField(area,title,initial[k]||'',k==='min'||k==='max'?'number':'text');el.maxLength=120;el.min=0;fields[k]=el;
 }
 const tri=[['','전체'],['yes','있음'],['no','없음']];
 const formats=[...new Set(collection.map(formatOf).filter(Boolean))].sort();
 for(const [k,title,opts] of [['lyrics','가사',tri],['cover','표지',tri],['ext','형식',[['','전체'],...formats.map(f=>[f,f.toUpperCase()])]],['star','최소 별점',[['','전체'],...[1,2,3,4,5].map(n=>[n,n+'점 이상'])]],['status','상태',[['','전체'],['ok','연결됨'],['lost','다시 연결 필요'],['liked','좋아요'],['edited','정보 수정됨']]]])fields[k]=fieldChoice(area,title,opts,initial[k]||'');
 const read=()=>Object.fromEntries(Object.entries(fields).map(([k,el])=>[k,el.value.trim()]));
 let timer;
 function count(){
  const f=read(),bad=+f.min<0||+f.max<0||f.max!==''&&+f.min>+f.max;
  apply.disabled=bad;apply.textContent=bad?'길이 확인':collection.filter(t=>matchesAdvanced(t,f)).length+'곡 보기';
 }
 for(const el of Object.values(fields))el.oninput=()=>{clearTimeout(timer);timer=setTimeout(count,100)};
 count();
}
function csvCell(value){
 let s=String(value??'').replace(/\0/g,'');
 if(/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
}
function catalogueCSV(items,paths=false){
 const headings=['제목','아티스트','원래 표기','앨범','길이(ms)','파일명','형식','크기(bytes)','별점','태그','좋아요','가사','표지','연결 상태','보관함'];
 if(paths)headings.push('폴더');
 const lines=[headings.map(csvCell).join(',')];
 for(const t of items){
  const row=[t.title,t.artist,credited(t),t.album,t.duration,t.file,formatOf(t),t.bytes>0?t.bytes:'',recordingLabels(t.id)?.rating||0,(recordingLabels(t.id)?.tags||[]).join(' / '),likedRecording(t.id)?'Y':'N',lyricVersion(t)?'Y':'N',t.cover||isDemo(t)?'Y':'N',t.temporary?(t.missing?'읽기 권한 필요':'임시 접근'):t.missing?'연결 끊김':'연결됨',recordingVisible(t)?'표시':'제외'];
  if(paths)row.push(t.folder||'');lines.push(row.map(csvCell).join(','));
 }
 return '\uFEFF'+lines.join('\r\n')+'\r\n';
}
function csvPanel(items,selected=false){
 const box=sheet('보관함 CSV 내보내기','organize');
 const folders=fieldChoice(box,'폴더 경로',[['0','포함하지 않음'],['1','포함']],'0');
 const hidden=selected?null:fieldChoice(box,'제외한 곡',[['0','포함하지 않음'],['1','포함']],'0');
 const input=()=>hidden?.value==='1'?tracks.filter(t=>!isDemo(t)&&!t.sameAs):items;
 box.append(node('p','','제목, 아티스트, 앨범, 파일명, 재생 길이, 별점과 태그 등을 UTF-8 CSV로 저장합니다. 음원과 가사 본문은 포함하지 않습니다.'));
 const apply=btn('저장 위치 선택',()=>{
  const text=catalogueCSV(input(),folders.value==='1');
  if(text.length>7500000||JSON.stringify(text).length>15000000)return toast('목록이 큽니다. 여러 곡 선택에서 나누어 내보내세요.');
  closeSheet();send('exportCatalog',{text});
 },'save','accent');
 group(box).append(apply);
 const update=()=>{apply.disabled=!input().length;apply.lastChild.textContent=input().length+'곡 저장 위치 선택'};
 if(hidden)hidden.onchange=update;update();
}
function organizer(){
 const box=sheet('보관함 정리','organize'),personal=tracks.filter(t=>!isDemo(t)&&!t.sameAs),items=personal.filter(inShelf);
 const intro=node('div','libraryHero');intro.append(node('small','','내 음악'),node('strong','',items.length.toLocaleString('ko-KR')+'곡'));
 const stats=node('div','orgStats');
 for(const [name,n] of [['앨범',new Set(items.map(albumKey)).size],['아티스트',new Set(items.map(t=>t.artist)).size],['제외한 곡',personal.length-items.length]]){
  const field=node('span','',name);field.append(node('b','',n.toLocaleString('ko-KR')));stats.append(field);
 }
 intro.append(stats);box.append(intro);
 const previous=tracks.filter(t=>t.sameAs).length;
 if(previous)action(box,'같은 파일의 이전 등록 · '+previous+'곡','undo',previousEntries);
 if(!personal.length)box.append(node('p','','음악을 추가하면 내 보관함을 정리할 수 있습니다.'));
 const quick=group(box);
 quick.append(btn('상세 검색',()=>advancedPanel(),'search','accent'),btn('제외한 곡',hiddenPanel,'undo'));
 box.append(node('h3','','확인과 정리'));
 for(const [label,ico,fn] of [['중복 곡 찾기','search',()=>duplicatePanel()],['누락 정보 검사','check',()=>coveragePanel(items)],['아티스트 별칭 통합','note',aliasPanel],['보관함 CSV 내보내기','save',()=>csvPanel(items)]]){
  const button=action(box,label,ico,fn);button.disabled=!personal.length;
 }
 box.append(node('h3','','여러 곡 일괄 편집'));
 action(box,'곡 선택 · 정보, 파일명, 표지','pen',()=>{
  closeSheet();switchLibrary(false);chooseView('library');selectTracks();
 }).disabled=!items.length;
 box.append(node('p','tiny','앨범 순서는 앨범 상세 화면에서 지정합니다.'));
}

