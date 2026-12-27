'use strict';
// Keep existing tab IDs stable for older backups, Android Back and tab history.
const navLabels=['전체 곡','앨범','좋아요','목록','탐색','홈'];
const navIcons=['note','album','heart','list','search','home'];
const defaultTabs=[5,0,1,2,3,4];
const orderTabs=()=>prefs.tabOrder||defaultTabs;
const hiddenTabs=()=>prefs.hiddenTabs||[];
const listedTabs=()=>orderTabs().filter(i=>!hiddenTabs().includes(i));
const isTab=i=>Number.isInteger(i)&&i>=0&&i<navLabels.length;
const validIndex=a=>Array.isArray(a)&&a.every(isTab)&&new Set(a).size===a.length;
function validPersonal(p){
 return validExtras(p)&&validCustom(p)&&(p.tabOrder===undefined||validIndex(p.tabOrder)&&p.tabOrder.length===6)&&
 (p.hiddenTabs===undefined||validIndex(p.hiddenTabs)&&!p.hiddenTabs.includes(0))&&
 (p.returnHere===undefined||typeof p.returnHere==='boolean')&&
 (p.pins===undefined||Array.isArray(p.pins)&&p.pins.length<=100&&p.pins.every(v=>v&&['album','artist','song'].includes(v.kind)&&idFormat.test(v.ref)))
}
function validDesign(l){
 return (l.pinKey===undefined||typeof l.pinKey==='string'&&pinKeyPattern.test(l.pinKey))&&(l.pinned===undefined||typeof l.pinned==='boolean')&&
 (l.artId===undefined||idFormat.test(l.artId))&&
 (l.picture===undefined||typeof l.picture==='string'&&l.picture.length<=150000&&/^\/9j\/[A-Za-z0-9+/]+=*$/.test(l.picture));
}
function syncTabs(){
 const order=orderTabs(),hidden=hiddenTabs();
 [...$('tabs').children].forEach((b,i)=>{b.style.order=order.indexOf(i);b.hidden=hidden.includes(i)});
 const tablet=matchMedia('(min-width:900px) and (min-height:600px)').matches;
 $('sideOpen').hidden=!tablet;
 if(!tablet||$('library').hidden)closeSide();
}
function tabEditor(){
 const box=sheet('홈과 탭 편집','tabEdit');
 box.append(node('p','','손잡이를 끌거나 화살표로 탭 순서를 바꾸세요. 전체 곡은 항상 사용할 수 있습니다.'));
 const holder=node('div','navEditor');box.append(holder);
 function draw(){
  holder.replaceChildren();
  orderTabs().forEach((i,index)=>{
   const line=node('div','row'),off=hiddenTabs().includes(i);
   const state=btn(navLabels[i],()=>{
    prefs.hiddenTabs=off?hiddenTabs().filter(n=>n!==i):hiddenTabs().concat(i);
    applyPrefs();if(i===tab&&!off)goTab(0);draw();
   },off?'add':'check','navSwitch'+(off?'':' on'));
   state.disabled=i===0;state.setAttribute('aria-pressed',!off);line.append(state,moveGrip(navLabels[i],index,to=>{prefs.tabOrder=moveItem(orderTabs(),index,to);applyPrefs();draw()}));
   for(const d of [-1,1]){
    const control=iconBtn(d<0?'up':'down',navLabels[i]+(d<0?' 앞으로':' 뒤로'),()=>{
     const a=orderTabs().slice();a.splice(index,1);a.splice(index+d,0,i);
     prefs.tabOrder=a;applyPrefs();draw()
    });control.disabled=index+d<0||index+d>=6;line.append(control)
   }
   holder.append(line);
  })
 }
 draw();
 action(box,'기본 탭으로 복원','undo',()=>{delete prefs.tabOrder;delete prefs.hiddenTabs;applyPrefs();draw()});
 const resume=action(box,'','clock',()=>{
  prefs.returnHere=prefs.returnHere===false;applyPrefs();update();savePlace()
 });
 function update(){resume.replaceChildren(svg('clock'),document.createTextNode('마지막 보관함 화면 복원  ·  '+(prefs.returnHere===false?'끔':'켬')))}
 update();box.append(node('p','','켜면 현재 탭과 상세 화면, 검색어, 스크롤 위치를 기기에 저장합니다. 끄면 저장한 위치가 사라집니다.'))
}
function closeSide(){
 $('sideVeil')?.remove();$('sideOpen').setAttribute('aria-expanded','false');
}
function showSide(){
 if($('sideVeil'))return closeSide();
 const veil=node('div');veil.id='sideVeil';
 const panel=node('aside','sidePanel');panel.setAttribute('aria-label','보관함 바로가기');
 const head=node('div','sideHead');head.append(svg('logo'),node('b','','SyncNote'),iconBtn('close','사이드바 닫기',closeSide));panel.append(head);
 if(detailLayout())libraryDrawer(panel);
 else{
 for(const i of listedTabs()){
  const b=action(panel,navLabels[i],navIcons[i],()=>{closeSide();visitTab(i)});
  b.classList.toggle('activeNav',i===tab)
 }
 panel.append(node('h3','','바로가기'));
 if(musicLayout()){
  action(panel,'음악 추가','add',()=>{closeSide();addMenu()});
  action(panel,'설정','settings',()=>{closeSide();settings()})
 }
 action(panel,'날짜별 감상 기록','clock',()=>{closeSide();dayPanel()});
 action(panel,'홈과 탭 편집','settings',()=>{closeSide();tabEditor()});
 for(const item of pinnedItems())action(panel,item.name,'pin',()=>{closeSide();item.open()});
 }
 veil.append(panel);veil.onclick=e=>{if(e.target===veil)closeSide()};
 $('library').append(veil);$('sideOpen').setAttribute('aria-expanded','true');
 if(!quietMotion())panel.animate([{transform:'translateX(-95%)'},{transform:'none'}],motionTiming(250))
}
let savePlaceTimer,placeReady=false;
function queuePlace(){
 if(!placeReady)return;
 clearTimeout(savePlaceTimer);savePlaceTimer=setTimeout(savePlace,160)
}
function savePlace(){
 if(!placeReady)return;
 const key='lastShelf';
 if(prefs.returnHere===false){localStorage.removeItem(key);return}
 const saved=packShelf(snapshotShelf());
 try{localStorage.setItem(key,JSON.stringify(saved))}catch{}
}
// Never persist live song arrays or callbacks in navigation history.
function packShelf(s,depth=0){
 s=liveShelf(s);
 const v=s.inside;
 const saved={tab:s.tab,resultKind:s.resultKind,songFilter:s.songFilter,top:s.top,side:s.side,limit:s.limit,search:s.search,query:s.query.slice(0,120),demo:showDemos,wide:wideLibrary};
 if(s.browser)saved.browser=s.browser;
 if(s.tab===5)saved.rails=s.rails;
 if(s.category&&depth<10)saved.category=packShelf(s.category,depth+1);
 if(v?.curated){saved.curated=v.curated;saved.period=v.period||''}
 else if(v?.discovery){saved.discovery=v.discovery;saved.term=v.term;saved.name=v.name}
 else if(v?.hub)saved.hub=v.hub;
 else if(v?.detail){saved.detail=v.detail;saved.ref=v.ref;saved.group=v.group}
 else if(v?.feed){saved.feed=v.feed;saved.name=v.name}
 else if(lists.includes(v)){saved.index=lists.indexOf(v);saved.name=v.name}
 else if(v?.facet){saved.facet=v.facet;saved.name=v.name;saved.key=v.key;saved.favorites=!!v.favorites;saved.letter=v.letter}
 else if(v?.rule&&rules.includes(v.rule)){saved.rule=rules.indexOf(v.rule);saved.ruleName=v.rule.name}
 else if(v?.advanced)saved.advanced=v.advanced;
 else if(v){saved.top=0;saved.search=false;saved.query=''}
 if(v&&musicLayout()){
  saved.originTab=v.originTab;
  const previous=s.listParent||v.parent;
  if(previous&&depth<10)saved.parent=packShelf(previous,depth+1)
 }
 if(s.search&&s.tab===0&&musicLayout())saved.searchOrigin=searchOrigin;
 return saved
}
function unpackShelf(s,depth=0){
 if(depth>10||typeof s?.query!=='string')return null;
 if(prefs.returnHere===false||!s||s.demo!==showDemos||!listedTabs().includes(s.tab))return false;
 let v=null;
 if(s.curated){
  if(!musicLayout()||!Object.prototype.hasOwnProperty.call(mixNames,s.curated)||s.tab!==5)return false;
  v={curated:s.curated,name:mixNames[s.curated],period:typeof s.period==='string'?s.period:''}
 }
 else if(s.discovery){
  if(!musicLayout()||s.tab!==5||!['chart','genre','tag'].includes(s.discovery)||typeof s.term!=='string'||typeof s.name!=='string')return false;
  v={discovery:s.discovery,term:s.term,name:s.name}
 }
 else if(s.hub){if(!musicLayout()||!['library','fresh','radio'].includes(s.hub))return false;v={hub:s.hub,name:musicPages[s.hub]}}
 else if(s.detail){
  if(!['album','artist'].includes(s.detail))return false;
  const ref=collection.find(t=>t.id===s.ref)||detailReplacement(s);
  if(!ref)return unpackShelf(s.parent,depth+1);
  v={detail:s.detail,ref:ref.id,name:ref[s.detail],group:pinGroup(ref,s.detail)}
 }else if(s.feed){
  if(s.tab!==4||!musicLayout()||typeof s.feed!=='string'||typeof s.name!=='string')return false;
  v={feed:s.feed,name:s.name,ids:[]}
 }else if(Number.isInteger(s.index)){
  v=lists[s.index];if(!v||s.name!==v.name)return unpackShelf(s.parent,depth+1)
 }else if(s.facet){
  if(!visibleFacets().includes(s.facet))return false;
  v={name:s.name,facet:s.facet,key:s.key,favorites:s.favorites===true,letter:typeof s.letter==='string'?s.letter:''}
 }else if(Number.isInteger(s.rule)){
  const rule=s.ruleName===undefined?rules[s.rule]:rules.find(r=>r.name===s.ruleName);
  if(!rule)return unpackShelf(s.parent,depth+1);
  v={name:rule.name,rule,storedRule:true}
 }else if(s.advanced&&s.tab===4){
  const advanced={};
  for(const key of ['title','artist','album','folder','file','tag','min','max','lyrics','cover','ext','star','status']){
   const val=s.advanced[key]??'';
   if(typeof val!=='string'||val.length>512)return false;
   advanced[key]=val
  }
  v={name:'상세 검색',advanced}
 }
 let listParent=null;
 if(musicLayout()&&v){
  const parent=s.parent&&unpackShelf(s.parent,depth+1)||null;
  if(v.feed&&!validFeed(v.feed,parent?.inside))return parent;
  if(lists.includes(v))listParent=parent;
  else{
   if(Object.prototype.hasOwnProperty.call(musicPages,s.originTab))v.originTab=s.originTab;
   v.parent=parent
  }
 }
 if(s.search&&['library','home','radio','fresh'].includes(s.searchOrigin))searchOrigin=s.searchOrigin;
 const category=!v&&[1,2,3].includes(s.tab)&&s.category?unpackShelf(s.category,depth+1):null;
 return {...s,inside:v,listParent,category}
}
function loadPlace(){
 const s=unpackShelf(pref('lastShelf',null));
 if(!s)return false;
 if(s.wide&&matchMedia('(min-width:960px) and (min-height:630px)').matches){wideLibrary=true;view='library';panes()}
 restoreShelf(s);resumeShelf(s.top);
 return true
}
function pinGroup(t,kind){
 return JSON.stringify([kind,isDemo(t),kind==='song'?recordingId(t.id):kind==='artist'?t.artist:albumKey(t)])
}
function samePin(p,t,kind){
 const ref=lookup(p.ref);
 return p.kind===kind&&!!ref&&pinGroup(t,kind)===pinGroup(ref,kind)
}
function pinnedRef(t,kind){
 return (prefs.pins||[]).find(p=>samePin(p,t,kind))
}
// A group pin survives removal of the track that happened to supply its cover.
function rememberPinGroups(){
 let changed=false;
 for(const p of prefs.pins||[]){
  const ref=lookup(p.ref);
  if(ref&&p.kind!=='song'){
   const primary=lookup(recordingId(ref.id));
   if(primary&&primary!==ref&&pinGroup(primary,p.kind)===pinGroup(ref,p.kind)){
    const from=p.kind+':'+p.ref;p.ref=primary.id;changed=true;
    if(prefs.pinSequence)prefs.pinSequence=[...new Set(prefs.pinSequence.map(k=>k===from?p.kind+':'+p.ref:k))]
   }
   const group=pinGroup(ref,p.kind);
   if(group!==p.group){p.group=group;changed=true}
  }
 }
 if(changed)store('prefs',prefs)
}
function releasePins(key,related=[],target=prefs){
 const pins=[],moved=new Map(),old=lookup(key);
 for(const pin of target.pins||[]){
  if(pin.ref!==key){pins.push(pin);continue}
  if(pin.kind==='song'){
   const candidates=registrationGroups.get(recordingId(key))||related;
   const ref=candidates.find(k=>k!==key&&visibleEntry(lookup(k)));
   if(ref){pins.push({...pin,ref,group:pinGroup(lookup(ref),'song')});moved.set('song:'+key,'song:'+ref)}
   continue
  }
  const group=old?pinGroup(old,pin.kind):pin.group;
  if(!group)continue;
  // The catalog promotes a remaining alias after Android reports the deletion.
  const matches=t=>t.id!==key&&(!t.sameAs||t.sameAs===key)&&pinGroup(t,pin.kind)===group;
  const replacement=tracks.find(t=>inShelf(t)&&matches(t))||tracks.find(t=>visibleEntry(t)&&matches(t))||tracks.find(matches);
  if(replacement){
   moved.set(pin.kind+':'+key,pin.kind+':'+replacement.id);
   pins.push({...pin,group,ref:replacement.id})
  }
 }
 target.pins=pins;
 if(target.pinSequence)target.pinSequence=[...new Set(target.pinSequence.map(k=>moved.get(k)||k).filter(k=>!k.endsWith(':'+key)))];
}
function togglePin(t,kind){
 const p=pinnedRef(t,kind),pins=(prefs.pins||[]).filter(x=>lookup(x.ref));
 if(!p&&kind==='song'&&(!recordingVisible(t)||!collection.some(item=>item.id===recordingId(t.id))))return toast('보관함에 표시되는 곡만 고정할 수 있습니다.');
 if(!p&&pins.length>=100)return toast('고정한 항목이 100개입니다. 기존 항목을 먼저 해제하세요.');
 const removed=new Set(pins.filter(x=>samePin(x,t,kind)).map(x=>kind+':'+x.ref));
 const updated={...prefs,pins:p?pins.filter(x=>!samePin(x,t,kind)):[{kind,ref:t.id,group:pinGroup(t,kind)},...pins]};
 if(prefs.pinSequence)updated.pinSequence=prefs.pinSequence.filter(k=>!removed.has(k)&&k!==kind+':'+t.id);
 if(!store('prefs',updated))return;
 Object.assign(prefs,updated);closeSheet();renderLibrary(true);toast(p?'고정을 해제했습니다.':'홈 상단에 고정했습니다.')
}
function openListPage(list,parent=null){
 if(!lists.includes(list)){closeSheet();toast('이 목록은 더 이상 없습니다.');return}
 searchListReturn=parent?{l:list,parent}:null;
 closeSheet();tab=3;inside=list;$('query').value='';$('searchbox').hidden=true;chooseView('library');renderLibrary()
}
function pinnedItems(){
 const out=[],available=new Set(collection.map(t=>t.id)),seen=new Set();
 const ranks=new Map((prefs.pinSequence||[]).map((k,i)=>[k,i]));
 const rank=p=>ranks.get(p.kind+':'+p.ref)??-1;
 for(const p of [...(prefs.pins||[])].sort((a,b)=>rank(a)-rank(b))){
  const ref=lookup(p.ref);if(!ref)continue;
  const group=pinGroup(ref,p.kind);
  if(seen.has(group))continue;
  const t=p.kind==='song'?(available.has(recordingId(ref.id))&&recordingVisible(ref)?ref:null):
   available.has(ref.id)?ref:collection.find(x=>pinGroup(x,p.kind)===group);
  if(!t)continue;
  seen.add(group);
  const key=p.kind+':'+p.ref;
  if(p.kind==='song'){
   out.push({key,name:t.title,type:'노래',t,open:()=>startTrack(t,collection),menu:()=>trackMenu(t)});continue
  }
  out.push({key,name:t[p.kind],type:p.kind==='artist'?'아티스트':'앨범',t,open:()=>openDetail(t,p.kind),menu:()=>collectionMenu(t,p.kind)})
 }
 for(const list of lists)if(list.pinned)out.push({key:'list:'+list.pinKey,name:list.name,type:'플레이리스트',list,open:()=>openListPage(list,snapshotShelf()),menu:()=>listMenu(list)});
 return out.sort((a,b)=>(ranks.get(a.key)??-1)-(ranks.get(b.key)??-1))
}
function collectionMenu(t,kind){
 const box=sheet(kind==='album'?'앨범':'아티스트','nowMenu');
 const badge=songBadge(t);
 badge.querySelector('.desc').replaceChildren(node('b','',t[kind]),node('small','',kind==='album'?[t.artist,t.genre].filter(Boolean).join(' · '):'아티스트'));box.append(badge);
 if(musicLayout()){
  collectionActions(box,t,kind);
  action(box,(kind==='album'?'앨범':'아티스트')+' 정보 공유','share',()=>shareSummary(kind,t));
  action(box,'스테이션 생성','air',()=>songStation(t))
 }
 if(kind==='album'){
  const all=detailTracks(t,'album');
  action(box,'트랙 순서 · '+all.length+'곡','list',()=>arrangeAlbum(t));
  action(box,'앨범 표지 일괄 적용','folder',()=>coverPanel(all))
 }else{
  action(box,'아티스트 정보','note',()=>artistInfo(t));
  badge.append(artistStar(t,()=>collectionMenu(t,kind)))
 }
 if(!detailLayout()||inside?.ref!==t.id||inside?.detail!==kind)action(box,t[kind]+' 열기',kind==='album'?'album':'note',()=>openDetail(t,kind));
 action(box,pinnedRef(t,kind)?'홈 고정 해제':'홈에 고정','pin',()=>togglePin(t,kind));
 action(box,'표지 확대','expand',()=>zoomArt(t));
 action(box,'전체 재생','play',()=>{const a=detailTracks(t,kind);const items=kind==='album'?orderedAlbum(a,t):a;startTrack(items.find(x=>!x.missing)||items[0],items)})
}
function homePage(root,top){
 $('heading').textContent='홈';root.className='homePage';
 const edit=iconBtn('settings','홈과 탭 편집',tabEditor),clock=btn('감상 기록',dayPanel,'clock');
 const tools=node('div','homeTools');tools.append(clock,edit);$('bar').append(tools);
 const groups=smartGroups(collection,latestStats),seen=new Set(),fresh=[];
 for(let i=collection.length-1;i>=0&&fresh.length<18;i--){
  const t=collection[i],k=albumKey(t);if(!seen.has(k)){fresh.push(t);seen.add(k)}
 }
 function section(title,cards,kind=''){
  if(!cards.length)return;
  const part=node('section','homeSection '+kind),rail=node('div','homeRail');
  const heading=node('h2','',title);
  if(kind==='pins')heading.append(btn('편집',pinEditor));
  part.append(heading,rail);
  for(const c of cards){
   const b=btn('',c.open,null,'homeCard'),pic=node('i');
   if(c.list)listPicture(pic,c.list);else art(pic,c.t);
   b.append(pic,desc(c.name,c.type));b.holdMenu=c.menu;if(kind==='pins')coverUnpin(rail,b,c);else rail.append(b)
  }
  root.append(part)
 }
 section('고정한 항목',pinnedItems(),'pins');
 for(const [i,title] of [[0,'최근 들은 곡'],[1,'자주 듣는 곡']]){
  const set=groups[i][1];
  section(title,set.slice(0,16).map(t=>({t,name:t.title,type:t.artist,open:()=>startTrack(t,set),menu:()=>trackMenu(t)})),'playShelf');
 }
 chartStrip(root);
 section('최근 추가한 앨범',fresh.map(t=>({t,name:t.album,type:t.artist,open:()=>openDetail(t,'album'),menu:()=>collectionMenu(t,'album')})));
 if(!fresh.length)action(root,'음악 추가','add',addMenu);
 root.append(node('p','homeHint','노래, 앨범, 아티스트, 목록을 길게 눌러 홈 상단에 고정하세요.'));
 root.scrollTop=top
}
function dayPanel(){
 const box=sheet('날짜별 감상 기록','daily');
 box.append(node('p','','기록을 읽는 중…'));send('dayLog')
}
function showDays(rows){
 if(sheetType!=='daily')return;
 const box=$('content'),selectedDate=box.querySelector('.dayNav select')?.value;
 const position=box.scrollTop,loaded=box.querySelectorAll('.dayEntry').length;
 const days=new Map(),allowed=new Map(collection.map(t=>[t.id,t]));
 for(const row of rows){
  const date=row.slice(0,10),t=historyTrack(row.slice(17),allowed);if(!t)continue;
  if(!days.has(date))days.set(date,[]);days.get(date).push({at:row.slice(11,16),t})
 }
 box.replaceChildren();
 if(!days.size){box.append(node('p','','아직 기록이 없습니다. v2.6.0부터 새로 재생한 곡을 날짜별로 모아 드립니다.'));return}
 const dates=[...days.keys()],nav=node('div','dayNav'),picker=node('select'),entries=node('div','dayRows');
 picker.setAttribute('aria-label','감상 날짜');
 for(const date of dates)picker.add(new Option(date+'  ·  '+days.get(date).length+'회',date));
 const prev=iconBtn('left','이전 날짜',()=>move(1)),next=iconBtn('right','다음 날짜',()=>move(-1));
 nav.append(prev,picker,next);box.append(nav,entries);
 const keep=days.has(selectedDate);if(keep)picker.value=selectedDate;
 function move(d){picker.selectedIndex+=d;draw()}
 function draw(restore=false){
  const set=days.get(picker.value),items=[...new Set(set.map(x=>x.t))];
  prev.disabled=picker.selectedIndex===dates.length-1;next.disabled=picker.selectedIndex===0;
  entries.replaceChildren();let index=0;
  function more(){
   const end=Math.min(index+(restore&&!index?Math.max(loaded,60):60),set.length);
   while(index<end){
    const {t,at}=set[index++],b=btn('',()=>startTrack(t,items),null,'dayEntry'),p=node('i');art(p,t);b.append(p,desc(t.title,t.artist),node('time','',at));entries.append(b)
   }
   if(index<set.length){const b=action(entries,'더 보기','down',()=>{b.remove();more()})}
  }
  more();box.scrollTop=restore?position:0
 }
 picker.onchange=()=>draw();draw(keep)
}
function listPicture(pic,list){
 pic.className='listPicture';pic.replaceChildren();pic.removeAttribute('style');
 if(list.picture){pic.style.backgroundImage='url("data:image/jpeg;base64,'+list.picture+'")';return}
 const groups=new Set(),tiles=[];
 const selected=list.artId&&list.ids.includes(list.artId)&&listArtwork(list.artId);
 for(const key of selected?[list.artId]:list.ids){
  const t=listArtwork(key);if(!t||groups.has(albumKey(t)))continue;
  groups.add(albumKey(t));tiles.push(t);if(tiles.length===4)break;
 }
 if(!tiles.length){pic.append(svg('list'));return}
 if(tiles.length>1)pic.classList.add('collage');
 for(let i=0;i<(tiles.length===1?1:4);i++){
  const thumb=node('i');art(thumb,tiles[i%tiles.length]);pic.append(thumb)
 }
}
function patchList(list,fields){
 const i=lists.indexOf(list);
 if(i<0){toast('이 목록은 더 이상 없습니다.');return false}
 const next=lists.slice();next[i]={...list,...fields};
 if(fields.ids)next[i].ids=currentMembers(fields.ids);
 if(next[i].artId&&!next[i].ids.includes(next[i].artId))next[i].artId=undefined;
 if(!validDesign(next[i])){toast('이 이미지는 사용할 수 없습니다.');return false}
 if(!store('lists',next))return false;
 Object.assign(list,next[i]);renderLibrary(true);return true
}
function listMenu(list){
 const box=sheet('플레이리스트','nowMenu'),pic=node('i'),badge=node('div','songBadge');listPicture(pic,list);
 badge.append(pic,desc(list.name,listCount(list)));box.append(badge);
 if(detailLayout()){
  if(inside!==list)action(box,'목록 열기','list',()=>openListPage(list,snapshotShelf()));
  action(box,'정렬','sort',()=>mixSortPanel(list));
  action(box,'음악 추가','add',()=>addLocalSongs(list));
  if(inside===list)action(box,'목록 검색','search',()=>{closeSheet();$('find').click()});
  if(inside===list&&displayed.length)action(box,'여러 곡 선택','pick',()=>{closeSheet();$('multi').click()})
 }else action(box,'목록 열기','list',()=>openListPage(list,inside===list?playlistParent():snapshotShelf()));
 action(box,list.pinned?'홈 고정 해제':'홈에 고정','pin',()=>{if(patchList(list,{pinned:!list.pinned}))closeSheet()});
 action(box,'표지 디자인','album',()=>designList(list));
 action(box,'이름과 순서 편집','pen',()=>editList(list));
 if(detailLayout())customListActions(box,list)
}
function designList(list){
 const box=sheet('플레이리스트 표지','listDesign'),preview=node('i','');
 listPicture(preview,list);box.append(preview);
 function applyCover(picture){
  if(lists.includes(list)&&patchList(list,{picture,artId:undefined}))designList(list)
 }
 function update(artId){if(patchList(list,{artId,picture:undefined}))designList(list)}
 action(box,'자동 콜라주','columns',()=>update(undefined));
 action(box,'기기에서 사진 선택','folder',()=>coverSource(false,applyCover));
 action(box,'표지 사진 촬영','camera',()=>coverSource(true,applyCover));
 box.append(node('h3','','수록곡 표지 선택'));
 const grid=node('div','designGrid');box.append(grid);
 let cursor=0;
 function more(){
  const end=Math.min(list.ids.length,cursor+48);
  while(cursor<end){
   const key=list.ids[cursor++],t=listArtwork(key);if(!t)continue;
   const b=btn('',()=>update(key)),pic=node('i');art(pic,t);b.append(pic);
   b.setAttribute('aria-label',t.title);b.setAttribute('aria-pressed',list.artId===key);grid.append(b)
  }
  if(cursor<list.ids.length){const b=action(box,'더 보기','down',()=>{b.remove();more()})}
 }
 more()
}
function photoResult(reply){
 const pending=pendingListPhoto;
 if(!pending||pending.token!==reply?.token)return;
 pendingListPhoto=null;
 if(reply.picture&&validDesign({picture:reply.picture}))pending.apply(reply.picture)
}
function closeZoom(){
 const root=$('artViewer');if(!root)return;
 root.remove();$('library').inert=false;$('player').inert=false;
 root.origin?.focus?.({preventScroll:true})
}
function zoomArt(t){
 if(!t)return;
 closeSheet();closeZoom();
 const root=node('div');root.id='artViewer';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
 root.setAttribute('aria-label',t.album+' 표지');root.origin=document.activeElement;
 $('library').inert=true;$('player').inert=true;
 const photo=node('div','zoomPhoto'),pic=node('i'),bar=node('div','zoomBar'),label=node('b');
 art(pic,t);
 if(t.cover&&(!isDemo(t)||t.custom))pic.style.backgroundImage='url("art/'+t.id+'?v='+t.cover+'")';
 photo.append(pic);
 let scale=1,x=0,y=0,start=0,base=1,last=0;
 const points=new Map(),distance=()=>{const [a,b]=[...points.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
 function apply(n){
  scale=clamp(n,1,4);
  const edge=pic.clientWidth*(scale-1)/2;
  x=clamp(x,-edge,edge);y=clamp(y,-edge,edge);
  pic.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
  label.textContent=Math.round(100*scale)+'%';
 }
 const exit=iconBtn('close','표지 닫기',closeZoom);
 bar.append(iconBtn('minus','축소',()=>apply(scale-.5)),label,iconBtn('add','확대',()=>apply(scale+.5)),btn('원본',()=>apply(1)));
 const title=node('div','zoomName');title.append(desc(t.album||t.title,t.artist),exit);root.append(photo,title,bar);
 document.body.append(root);apply(1);exit.focus({preventScroll:true});
 photo.onpointerdown=e=>{
  photo.setPointerCapture(e.pointerId);points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(points.size===2){start=Math.max(1,distance());base=scale;last=0}
  else if(points.size===1){
   const now=Date.now();if(now-last<300){apply(scale>1?1:2);last=0}else last=now
  }
 };
 photo.onpointermove=e=>{
  const p=points.get(e.pointerId);if(!p)return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(points.size===2)apply(base*distance()/start);
  if(points.size===1){x+=dx;y+=dy;apply(scale)}
 };
 photo.onpointerup=photo.onpointercancel=e=>points.delete(e.pointerId);
 root.onkeydown=e=>{if(e.key==='Escape')closeZoom()}
}
function clearTray(){document.querySelector('.swipeTray')?.remove()}
function swipeTray(el,t){
 clearTray();const tray=node('div','swipeTray');
 const next=btn('다음 재생',()=>{
  const changed=moveRecording(t);clearTray();toast(changed?'다음에 재생합니다.':'이미 다음 곡입니다.')
 },'next');
 next.disabled=!id||recordingId(t.id)===recordingId(id)||t.missing;
 tray.append(next,btn(likedRecording(t.id)?'좋아요 취소':'좋아요',()=>{clearTray();favorite(t)},'heart'),btn('목록 추가',()=>{clearTray();toList(t)},'add'),iconBtn('close','닫기',clearTray));
 el.append(tray);revealPane(tray)
}
function bindPersonal(){
 click('sideOpen',showSide);
 const shelf=$('shelf');shelf.addEventListener('scroll',queuePlace,{passive:true,capture:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)savePlace()});
 window.addEventListener('pagehide',savePlace);
 window.addEventListener('resize',syncTabs);
 let touch=null,timer,hint,block=null;
 function reset(){
  clearTimeout(timer);clearTimeout(hint);
  if(touch){touch.button.style.removeProperty('transform');touch.button.classList.remove('dragTrack','holdHint','cardDown');touch=null}
 }
 function hold(d){
  if(touch!==d||d.live||document.hidden||sheetType||!d.button.isConnected)return;
  block=d.button;reset();pulse(false,false,true);d.button.holdMenu()
 }
 document.addEventListener('pointerdown',e=>{
  block=null;if(!e.target.closest('.swipeTray'))clearTray();
 },true);
 shelf.addEventListener('pointerdown',e=>{
  reset();
  const b=e.target.closest('button');if(!e.isPrimary||e.button!==0||!b?.holdMenu)return;
  const d=touch={button:b,x:e.clientX,y:e.clientY,pointer:e.pointerId,track:b.swipeSong};
  if(b.closest('#library[data-surface=home] .musicRail'))b.classList.add('cardDown');
  if(detailLayout()&&!quietMotion())hint=setTimeout(()=>{if(touch===d&&!d.live)b.classList.add('holdHint')},120);
  timer=setTimeout(()=>hold(d),detailLayout()?440:500)
 });
 shelf.addEventListener('pointermove',e=>{
  const d=touch;if(!d||d.pointer!==e.pointerId)return;
  const dx=e.clientX-d.x,dy=e.clientY-d.y;
  if(Math.max(Math.abs(dx),Math.abs(dy))<9&&!d.live)return;
  clearTimeout(timer);clearTimeout(hint);d.button.classList.remove('holdHint');
  if(!d.live&&(!d.track||Math.abs(dy)>Math.abs(dx))){
   if(d.button.classList.contains('cardDown'))block=d.button;
   return reset()
  }
  if(!d.live){d.live=true;d.button.setPointerCapture(e.pointerId)}
  d.button.classList.add('dragTrack');d.button.style.transform='translateX('+clamp(dx*.5,-58,58)+'px)'
 });
 shelf.addEventListener('pointerup',e=>{
  const d=touch;if(!d||e.pointerId!==d.pointer)return;reset();
  if(!d.live)return;block=d.button;
  if(Math.abs(e.clientX-d.x)>=45){pulse(true);swipeTray(d.button.parentNode,d.track)}
 });
 shelf.addEventListener('pointercancel',reset);
 window.addEventListener('pointerup',e=>{if(touch?.pointer===e.pointerId&&touch.button.classList.contains('cardDown'))reset()});
 shelf.addEventListener('scroll',()=>{if(touch&&!touch.live)reset()},{passive:true,capture:true});
 window.addEventListener('blur',reset);document.addEventListener('visibilitychange',reset);
 shelf.addEventListener('contextmenu',e=>{
  const b=e.target.closest('button');if(!b?.holdMenu)return;
  e.preventDefault();if(block===b||sheetType)return;if(touch)hold(touch);else if(e.button===2)b.holdMenu()
 });
 shelf.addEventListener('click',e=>{
  if(block&&block.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();block=null}
 },true)
}
