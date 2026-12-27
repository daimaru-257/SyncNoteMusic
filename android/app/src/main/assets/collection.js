'use strict';
// The collection browser uses the same list objects as the editor.
let listScope='all',listOrder='new',listDisplay='grid';
function browserSettings(){return {listScope,listOrder,listDisplay,albumFavoriteOnly}}
function restoreBrowserSettings(v){
 if(!v)return;
 if(['all','mine','smart','pin'].includes(v.listScope))listScope=v.listScope;
 if(['new','name','recent','count'].includes(v.listOrder))listOrder=v.listOrder;
 if(['grid','lines'].includes(v.listDisplay))listDisplay=v.listDisplay;
 if(typeof v.albumFavoriteOnly==='boolean')albumFavoriteOnly=v.albumFavoriteOnly
}
function saveBrowserSettings(){
 prefs.browserSettings=browserSettings();store('prefs',prefs)
}
function listBrowser(){return detailLayout()&&tab===3&&!inside}
function listFilterPanel(){
 const box=sheet('필터 기준','shelfOptions');
 const choices=(title,values,current,apply)=>{
  box.append(node('h3','',title));
  for(const [key,label] of values){
   const b=action(box,label,'check',()=>{apply(key);saveBrowserSettings();closeSheet();renderLibrary();if(listOrder==='recent')send('statistics')});
   b.setAttribute('aria-pressed',current===key)
  }
 };
 choices('표시',[['all','모든 플레이리스트'],['mine','직접 만든 목록'],['smart','스마트 목록'],['pin','고정한 목록']],listScope,k=>listScope=k);
 choices('정렬',[['new','최근 추가순'],['name','제목순'],['recent','최근 재생된 항목'],['count','노래 수가 많은 순']],listOrder,k=>listOrder=k);
 choices('보기',[['grid','격자'],['lines','목록']],listDisplay,k=>listDisplay=k)
}
function listCommands(){
 const box=sheet('플레이리스트','musicMenu');
 action(box,'새로운 플레이리스트','add',()=>createList(null));
 action(box,'필터 및 보기','filter',listFilterPanel);
 action(box,'스마트 목록 만들기','sort',()=>rulePanel());
 action(box,'가져오기 · 내보내기','folder',playlistTools);
 if(lists.length)action(box,'목록 복제 · 병합','list',combineLists);
 if(rules.length)action(box,'스마트 목록 관리','settings',()=>smartRows(sheet('스마트 목록 관리')));
 action(box,'설정','settings',settings)
}
// Group registrations only for membership tests. Keep the selected ID
// for playback, lyric edits, undo and export.
function recordingId(key){return lookup(key)?.sameAs||key}
// sameAs is supplied by the catalog only for registrations of the same file.
const registrationGroups=new Map();
function indexRegistrations(){
 registrationGroups.clear();
 for(const t of tracks)if(t.sameAs){
  if(!registrationGroups.has(t.sameAs))registrationGroups.set(t.sameAs,[t.sameAs]);
  registrationGroups.get(t.sameAs).push(t.id)
 }
}
// Aggregate only rows linked by Catalog. Files sharing a title stay independent.
// Navigation and library visibility follow the catalog entry. Playback and
// lyric edits keep the selected registration, including its own history.
function libraryEntry(t){
 return t?.sameAs?lookup(t.sameAs):t
}
function libraryEntries(items){
 return [...new Set(items.map(libraryEntry).filter(Boolean))]
}
// One row per audio file, but preserve distinct lyric registrations stored
// in an older playlist. Never deduplicate by title or lyric text.
function lyricTargets(items,list=null){
 const sources=items.slice();
 if(list){
  const selected=new Set(items.map(t=>recordingId(t.id)));
  for(const k of list.ids){
   const t=lookup(k);
   if(selected.has(recordingId(k))&&visibleEntry(t)&&link(t))sources.push(t)
  }
 }
 const unique=new Map();
 for(const source of sources){
  const t=lookup(source.id)||source;
  const target=lyricVersion(t)||t;
  unique.set(target.id,target)
 }
 return [...unique.values()]
}
function listArtwork(key){
 const t=lookup(key);
 if(!recordingVisible(t))return null;
 const main=libraryEntry(t);
 return t.cover?t:main
}
function recordingVisible(t){
 return visibleEntry(t)&&inShelf(lookup(recordingId(t.id)))
}
// Only registrations linked by the Android catalog represent the same audio.
const sameRecording=(x,y)=>recordingId(x)===recordingId(y);
function uniqueSongs(items,preferred){
 return playbackKeys(items.map(t=>t.id),preferred).map(lookup)
}
function lyricVersion(t){
 if(!t)return null;
 if(link(t)&&(!t.sameAs||visibleEntry(t)))return t;
 const keys=registrationGroups.get(recordingId(t.id));
 if(!keys)return null;
 let best=null;
 for(const k of keys){
  const other=lookup(k);
  if(!visibleEntry(other)||!link(other))continue;
  if(!other.missing&&likes.has(k))return other;
  if(!best||best.missing&&!other.missing)best=other
 }
 return best
}
function lyricSongs(items){return items.map(lyricVersion).filter(Boolean)}
function recordingLabels(key){
 const group=registrationGroups.get(recordingId(key));
 if(!group)return labels[key];
 const tags=new Map();let rating=0;
 for(const k of group){
  const entry=labels[k];if(!entry||!visibleEntry(lookup(k)))continue;
  rating=Math.max(rating,entry.rating);
  for(const tag of entry.tags)tags.set(normalizeTerm(tag),tag)
 }
 return {rating,tags:[...tags.values()]}
}
function recordingStats(raw){
 if(!registrationGroups.size)return raw;
 const totals={...raw};
 for(const group of registrationGroups.values()){
  for(const metric of ['count','ms','last']){
   let sum=0;
   for(const k of group){
    const x=Number(raw[metric+'.'+k])||0;
    sum=metric==='last'?Math.max(sum,x):sum+x
   }
   for(const k of group)totals[metric+'.'+k]=sum
  }
 }
 return totals
}
// The log keeps every event. Use its own registration when playback is possible.
function historyTrack(key,allowed){
 const primary=allowed.get(recordingId(key));
 if(!primary)return null;
 const actual=lookup(key);
 if(actual&&actual.sameAs&&!visibleEntry(actual))return null;
 return actual&&!actual.missing?actual:primary
}
function favoriteVersion(t){
 const selected=lookup(likedRegistration(t.id));
 return selected&&(!selected.missing||t.missing)?selected:t
}
function likedRegistration(key){
 const siblings=registrationGroups.get(recordingId(key));
 return siblings?siblings.find(k=>likes.has(k)&&visibleEntry(lookup(k))):(likes.has(key)?key:null)
}
function likedRecording(key){return !!likedRegistration(key)}
function changeLiked(set,key,on){
 if(on&&(!lookup(key)||deletedRegistrations.has(key)))return;
 const siblings=registrationGroups.get(recordingId(key))||[key];
 if(on){
  if(!siblings.some(k=>set.has(k)&&visibleEntry(lookup(k))))set.add(key)
 }else for(const k of siblings)set.delete(k)
}
// Keep the first slot for each file, but honor a direct tap and the current decoder.
function playbackKeys(keys,preferred){
 const chosen=new Map();
 for(const k of keys){
  const t=lookup(k);if(!t)continue;
  const ref=recordingId(k),old=chosen.get(ref);
  if(!old||k===preferred||old!==preferred&&lookup(old).missing&&!t.missing)chosen.set(ref,k)
 }
 return [...chosen.values()]
}
function visibleEntry(t){return !!t&&!hiddenSongs.has(t.id)&&!hiddenSongs.has(recordingId(t.id))}
function listItems(list){return uniqueSongs(list.ids.map(lookup).filter(visibleEntry))}
// Catalog removals can arrive while a playlist dialog is open. Retain
// temporarily unavailable and hidden tracks; only remove confirmed deletions.
const deletedRegistrations=new Set();
function currentMembers(keys){return keys.filter(k=>!deletedRegistrations.has(k))}
function liveMembers(keys){return currentMembers(keys).filter(k=>lookup(k))}
function addMembers(list,keys){
 const live=liveMembers([...keys]);
 const ids=appendListMembers(list.ids,live),added=ids.length-list.ids.length;
 if(!added){closeSheet();toast(live.length?'이미 담긴 곡입니다.':'새로 추가할 수 있는 곡이 없습니다.');return}
 if(patchList(list,{ids})){closeSheet();toast(added+'곡을 추가했습니다.')}
}
// A hidden registration retains its lyrics but must not block a visible
// version from entering this playlist. Playback queues keep their own rules.
function listedRecordings(keys){
 return new Set(keys.filter(k=>!lookup(k)||visibleEntry(lookup(k))).map(recordingId))
}
function appendListMembers(existing,keys){
 return appendRecordings(existing,keys,listedRecordings(existing))
}
function appendRecordings(existing,keys,taken=new Set(existing.map(recordingId))){
 const next=existing.slice();
 for(const k of keys){
  const ref=recordingId(k);
  if(!taken.has(ref)){taken.add(ref);next.push(k)}
 }
 return next
}
function listCount(list){
 const shown=listItems(list).length;
 const total=new Set(list.ids.map(recordingId)).size;
 return shown===total?shown+'곡':'표시 '+shown+'곡 · 전체 '+total+'곡'
}
function listGrid(root,q,top,expanded){
 $('bar').hidden=true;
 root.className='playlistShelf '+(listDisplay==='grid'?'tiles':'lines');
 const show=name=>artistMatches(name,q);
 const entries=[];
 const starName='즐겨찾는 노래';
 if(listScope==='all'&&show(starName)){
  const liked=favoriteSongs(collection);
  entries.push({name:starName,items:liked,favorite:true,open:()=>openCurated('favorites')})
 }
 const more=[];
 if(listScope!=='smart'){
  for(let i=lists.length-1;i>=0;i--){
   const l=lists[i];if(!show(l.name)||listScope==='pin'&&!l.pinned)continue;
   more.push({name:l.name,list:l,items:listItems(l),open:()=>{const parent=snapshotShelf();openListPage(l,parent)},menu:()=>listMenu(l)})
  }
 }
 if(listScope==='all'||listScope==='smart'){
  for(const r of rules){
   if(!show(r.name))continue;
   more.push({name:r.name,smart:true,items:collection.filter(t=>matchesRule(t,r)),open:()=>openRule(r,snapshotShelf()),menu:()=>rulePanel(r)})
  }
 }
 if(listOrder==='name')more.sort((a,b)=>collator.compare(a.name,b.name));
 if(listOrder==='recent'){
  for(const e of more)e.latest=e.items.reduce((n,t)=>Math.max(n,Number(latestStats['last.'+t.id])||0),0);
  more.sort((a,b)=>b.latest-a.latest)
 }
 if(listOrder==='count')more.sort((a,b)=>b.items.length-a.items.length);
 entries.push(...more);
 if(!entries.length){
  root.append(node('p','empty','표시할 플레이리스트가 없습니다.'));
  if(listScope!=='all')action(root,'모두 보기','list',()=>{listScope='all';saveBrowserSettings();renderLibrary()});
  action(root,'새로운 플레이리스트','add',()=>createList(null))
 }
 let pos=0;
 function append(){
  const end=Math.min(entries.length,Math.max(expanded,pos+60));
  while(pos<end){
   const e=entries[pos++],tile=node('div','mixTile'),b=btn('',e.open,null,'musicTile'),pic=node('i');
   if(e.favorite){pic.className='listPicture favPic';pic.append(svg('star'))}
   else listPicture(pic,e.list||{ids:ids(e.items)});
   b.append(pic,desc(e.name,(e.smart?'스마트 목록 · ':'')+e.items.length+'곡'));
   if(e.menu)b.holdMenu=e.menu;
   tile.append(b);
   if(e.menu){
    const button=iconBtn('dots',e.name+' 메뉴',e.menu);button.className='mixMore';tile.append(button)
   }
   root.append(tile)
  }
  root.dataset.limit=String(pos);
  if(pos<entries.length)appendPageControl(root,'더 보기',append)
 }
 append();root.scrollTop=top
}

function songBrowserHead(count){
 const bar=node('div','browserHead'),shuffle=btn('임의 재생',()=>$('mix').click(),'shuffle'),play=btn('재생',()=>$('all').click(),'play');
 const label=node('small','',count);
 bar.append(label,play,shuffle);
 return bar
}
const lazyMusicPage=new IntersectionObserver(entries=>{
 for(const entry of entries){
  if(!entry.isIntersecting)continue;
  const b=entry.target;
  lazyMusicPage.unobserve(b);
  if(b.isConnected&&!$('library').hidden&&detailLayout()&&$('shelf').contains(b))b.click()
 }
},{root:document.getElementById('shelf'),rootMargin:'0px 0px 240px 0px'});
function appendPageControl(root,label,next){
 const b=btn(label,()=>{lazyMusicPage.unobserve(b);b.remove();next()},'down','action');
 root.append(b);
 if(detailLayout())lazyMusicPage.observe(b);
 return b
}

function customListActions(box,list){
 const items=listItems(list);
 if(items.length)action(box,'플레이리스트 정보 공유','share',()=>sharePlaylist(list.name,items));
 for(const [label,how,ico] of [['다음에 재생','next','next'],['대기열에 추가','end','playlist']]){
  if(items.length)action(box,label,ico,()=>{closeSheet();enqueueMatches(items,how)})
 }
 action(box,'목록 삭제','trash',()=>confirmSheet('「'+list.name+'」 플레이리스트를 삭제할까요?',()=>removeList(list)))
}
function libraryDrawer(panel){
 for(const [dest,label] of Object.entries(musicPages)){
  const b=action(panel,label,{home:'home',fresh:'stack',radio:'air',library:'books',search:'search'}[dest],()=>{closeSide();visitMusic(dest)});
  b.classList.toggle('activeNav',musicDestination()===dest)
 }
 const footer=node('div','drawerFoot');panel.append(footer);
 action(footer,'음악 추가','add',()=>{closeSide();addMenu()});
 action(footer,'설정','settings',()=>{closeSide();settings()})
}

// Keep album and song ordering separate from the editor's library order.
let albumFavoriteOnly=false;
const shelfOrders={songs:['title','recent','artist','editor'],albums:['title','recent','artist','newDate','oldDate','editor']};
function musicOrderFor(key){
 const saved=pref('shelfOrder.'+key,'');
 return shelfOrders[key].includes(saved)?saved:(prefs.sort?'editor':'title')
}
function shelfOrderPanel(key){
 const box=sheet('정렬 기준','shelfOptions'),current=musicOrderFor(key);
 for(const k of shelfOrders[key]){
  const b=action(box,{title:'제목',recent:'최근 추가된 항목',artist:'아티스트',newDate:'발매일 최신순',oldDate:'발매일 오래된순',editor:'보관함 정렬 사용'}[k],'check',()=>{
   if(!store('shelfOrder.'+key,k))return;
   closeSheet();renderLibrary()
  });
  b.setAttribute('aria-pressed',current===k)
 }
 action(box,'세부 정렬 및 검색','sort',()=>{$('sort').click()});
 if(displayed.length)action(box,'여러 곡 선택','pick',()=>{$('multi').click()});
 action(box,'더 보기','dots',musicMenu)
}
function albumFilterPanel(){
 const box=sheet('필터 기준','shelfOptions');
 for(const on of [false,true]){
  const b=action(box,on?'즐겨찾는 노래가 있는 앨범':'모든 앨범','check',()=>{
   albumFavoriteOnly=on;saveBrowserSettings();closeSheet();renderLibrary()
  });b.setAttribute('aria-pressed',on===albumFavoriteOnly)
 }
}
function sectionKey(name){
 const group=initialGroup(name||'');
 if(group!=='#')return group;
 const ch=(name||'').trim().charAt(0);
 return /[ぁ-ヿ]/.test(ch)?'あ–ン':/[㐀-鿿]/.test(ch)?'漢字':'#'
}
function orderForBrowser(items,albums){
 const key=albums?'albums':'songs',sort=musicOrderFor(key);
 let sorted=items;
 if(albums&&albumFavoriteOnly){
  const fav=new Set(collection.filter(t=>likedRecording(t.id)).map(albumKey));
  sorted=items.filter(t=>fav.has(albumKey(t)))
 }
 if(sort==='editor')return sorted;
 if(sort==='newDate'||sort==='oldDate'){
  if(!dateScan){
   const pending=collection.filter(t=>!isDemo(t)&&!t.missing&&t.releaseDate==null);
   if(pending.length){dateScan={token:++dateSerial,keys:ids(pending),ref:'all-albums',pos:0};nextDates()}
  }
  const stamp=new Map(),keys=new Map();
  for(const t of sorted){
   const k=albumKey(t);keys.set(t,k);stamp.set(k,Math.max(stamp.get(k)||0,releaseNumber(t.releaseDate)))
  }
  return sorted.sort((a,b)=>{
   const x=stamp.get(keys.get(a)),y=stamp.get(keys.get(b));
   return ((x&&y)?(sort==='oldDate'?x-y:y-x):y-x)||collator.compare(a.album,b.album)
  })
 }
 if(sort==='recent'){
  const order=new Map(collection.map((t,i)=>[t.id,i]));
  return sorted.sort((a,b)=>order.get(b.id)-order.get(a.id))
 }
 const field=sort==='artist'?'artist':albums?'album':'title';
 const section=new Map(sorted.map(t=>[t,sectionKey(t[field])]));
 return sorted.sort((a,b)=>collator.compare(section.get(a),section.get(b))||
  collator.compare(a[field]||'',b[field]||'')||collator.compare(a.album||'',b.album||'')||collator.compare(a.title,b.title))
}
function browserHeading(track,albums,sort){
 if(sort==='artist')return sectionKey(track.artist);
 return sort==='title'?sectionKey(albums?track.album:track.title):''
}
function numberedSongs(root,items,top){
 const mode=musicOrderFor('songs'),rows=[null];$('bar').hidden=true;
 let previous='';
 for(const t of items){
  const letter=browserHeading(t,false,mode);
  if(letter&&letter!==previous){previous=letter;rows.push(letter)}
  rows.push(t)
 }
 const draw=t=>!t?songBrowserHead($('heading').textContent):typeof t==='string'?node('h3','sortLetter',t):row(t,items);
 if(rows.length>300)windowRows(root,rows,draw,top,true);
 else{for(const t of rows)root.append(draw(t));root.scrollTop=top}
}
function orderedRecord(root,rows,index,sort){
 const t=rows[index][1][0],letter=browserHeading(t,true,sort);
 if(letter&&(!index||letter!==browserHeading(rows[index-1][1][0],true,sort)))root.append(node('h3','sortLetter',letter))
}

function inPlaylist(){return detailLayout()&&tab===3&&lists.includes(inside)}
// A row represents a recording. Its registrations travel together so
// reordering never changes the preferred audio or drops a lyric version.
function playlistGroups(keys){
 const groups=new Map();
 for(const k of keys){
  const ref=recordingId(k);
  if(!groups.has(ref))groups.set(ref,[]);
  groups.get(ref).push(k)
 }
 return [...groups.values()]
}
function playlistRepresentative(group){
 return listItems({ids:group})[0]?.id??group.find(k=>lookup(k))??group[0]
}
function orderMembers(list,order){
 const groups=playlistGroups(list.ids),lookupGroup=new Map(groups.map(g=>[recordingId(g[0]),g]));
 const chosen=groups.map(g=>lookup(playlistRepresentative(g))).filter(Boolean);
 const refs=order===-1?[...lookupGroup.keys()].reverse():sortLibrary(chosen,order).map(t=>recordingId(t.id));
 const next=[];
 for(const ref of refs)if(lookupGroup.has(ref)){next.push(...lookupGroup.get(ref));lookupGroup.delete(ref)}
 return next.concat([...lookupGroup.values()].flat())
}
function mixSortPanel(list){
 const box=sheet('플레이리스트 정렬','shelfOptions');
 for(const [label,order] of [['제목',1],['아티스트',2],['앨범',4],['재생 시간',6],['역순',-1]]){
  action(box,label,'sort',()=>{
   const sorted=orderMembers(list,order);
   if(list.ids.every((key,i)=>key===sorted[i])){closeSheet();return}
   confirmSheet('「'+list.name+'」에 '+label+' 정렬을 저장할까요?',()=>{
    if(patchList(list,{ids:orderMembers(list,order)}))closeSheet()
   },'listConfirm')
  })
 }
}
function addLocalSongs(list){
 const box=sheet('음악 추가','addLocalSongs'),field=node('input'),root=node('section','manyRows'),chosen=new Set(),taken=listedRecordings(list.ids);
 const available=collection.filter(t=>!taken.has(recordingId(t.id)));
 field.type='search';field.placeholder='노래 또는 아티스트';field.setAttribute('aria-label','추가할 음악 검색');
 const save=btn('추가',()=>{
  if(!chosen.size)return;
  addMembers(list,chosen)
 },null,'accent');
 save.disabled=true;
 const head=group(box);head.append(field,save);box.append(root);
 function refresh(){
  const q=normalizeTerm(field.value),matching=q?available.filter(t=>trackMatches(t,q)):available;
  root.onscroll=null;root.replaceChildren();
  if(!matching.length){root.append(node('p','empty',available.length?'검색 결과가 없습니다.':'현재 보관함에 추가할 곡이 없습니다.'));return}
  windowRows(root,matching,t=>{
   const b=btn('',()=>{
    if(chosen.has(t.id))chosen.delete(t.id);else chosen.add(t.id);
    markPick(b,chosen.has(t.id));save.disabled=!chosen.size;save.textContent=chosen.size?chosen.size+'곡 추가':'추가'
   },'check','action pickLocal');
   b.append(coverPic(t),desc(t.title,t.artist));markPick(b,chosen.has(t.id));return b
  },0)
 }
 field.refreshMembership=key=>{
  const idx=available.findIndex(t=>t.id===key);
  if(idx<0)return;
  available.splice(idx,1);chosen.delete(key);
  save.disabled=!chosen.size;save.textContent=chosen.size?chosen.size+'곡 추가':'추가';
  refresh()
 };
 field.oninput=refresh;refresh()
}
function suggestedSongs(root,list,items){
 if(!$('searchbox').hidden||!items.length)return;
 const taken=listedRecordings(list.ids),artists=new Set(),genres=new Set();
 for(const t of items){if(t.artist)artists.add(t.artist);if(t.genre)genres.add(t.genre)}
 const same=[],similar=[],other=[];
 for(const t of collection){
  if(t.missing||t.temporary||taken.has(recordingId(t.id))||!inShelf(t)||isDemo(t)!==isDemo(items[0]))continue;
  (artists.has(t.artist)?same:genres.has(t.genre)?similar:other).push(t)
 }
 const pool=same.concat(similar,other);
 if(!pool.length)return;
 const box=node('section','suggestedSongs'),header=node('header'),body=node('div');
 header.append(desc('추천곡','이 플레이리스트에 추가'));
 let offset=0;
 function update(){
  body.replaceChildren();
  for(let i=0;i<Math.min(5,pool.length);i++){
   const t=pool[(offset+i)%pool.length],line=node('div','suggestedRow');
   const b=btn('',()=>trackMenu(t),null,'smallTrack');
   b.append(coverPic(t),desc(t.title,t.artist));
   const add=iconBtn('add',t.title+' 추가',()=>{
    if(!lists.includes(list)||!visibleEntry(lookup(t.id)))return toast('목록이나 곡을 다시 확인해 주세요.');
    addMembers(list,[t.id])
   });
   line.append(b,add);body.append(line)
  }
 }
 if(pool.length>1)header.append(iconBtn('cycleChoices','다른 추천곡 보기',()=>{
  offset=(offset+Math.min(5,pool.length-1))%pool.length;update()
 }));
 box.append(header,body);root.append(box);update()
}
function mixDetail(root,items,top,expanded){
 const list=inside;
 $('bar').hidden=$('listTools').hidden=true;
 root.className='mixDetail';
 const hero=node('section','mixHero'),picture=btn('',()=>designList(list),null,'mixArt'),pic=node('i');
 picture.setAttribute('aria-label','플레이리스트 표지 디자인');listPicture(pic,list);picture.append(pic);
 const info=node('section','mixInfo'),duration=items.reduce((sum,t)=>sum+(t.duration||0),0);
 info.append(node('h2','',list.name),node('span','','나의 플레이리스트'),node('small','',items.length+'곡'+(duration?' · '+durationLabel(duration):'')));
 const actions=group(info);
 const mix=iconBtn('shuffle','임의 재생',()=>$('mix').click()),play=btn('재생',()=>$('all').click(),'play');
 mix.disabled=play.disabled=!items.some(t=>!t.missing);
 actions.append(mix,play,iconBtn('add','음악 추가',()=>addLocalSongs(list)));
 hero.append(picture,info);root.append(hero);
 let shown=0;
 function append(){
  const end=Math.min(items.length,Math.max(expanded,shown+100));
  while(shown<end){
   const t=items[shown++],line=row(t,items);
   if(!t.missing&&!t.temporary)line.querySelector('small').textContent=t.artist;
   root.append(line)
  }
  root.dataset.limit=String(end);
  if(shown<items.length)appendPageControl(root,'더 보기',append)
  else{
   if(!items.length&&$('query').value)root.append(node('p','empty','검색 결과가 없습니다.'));
   action(root,'음악 추가','add',()=>addLocalSongs(list)).classList.add('mixAdd');
   suggestedSongs(root,list,items)
  }
 }
 append();root.scrollTop=top
}
