'use strict';
// Reuse the catalog, selection, queue, search and history of the editor layout.
const musicLayout=()=>!prefs.editorLayout;
const musicPages={home:'홈',fresh:'새로운 음악',radio:'라디오',library:'보관함',search:'검색'};
function musicDestination(){
 if(inside?.originTab)return inside.originTab;
 const parent=playlistParent();
 if(parent?.tab===5&&!parent.inside)return 'home';
 if(inside?.discovery||parent?.category||parent?.search&&parent.tab===0||!inside&&searchCategory)return 'search';
 if(tab===0&&!inside&&!$('searchbox').hidden)return 'search';
 return inside?.hub||(tab===5&&!inside?'home':'library')
}
function musicTitle(){
 if(inside?.curated)return inside.curated==='picks'?'나만을 위한 추천':inside.curated==='replay'?'리플레이':'플레이리스트';
 if(inside?.hub)return musicPages[inside.hub];
 if(inside?.feed||inside?.advanced)return inside.name;
 if(inside?.detail)return inside.detail==='artist'?'아티스트':'앨범';
 if(inside?.facet)return inside.name;
 if(inside?.ids||inside?.rule)return '플레이리스트';
 return ['노래','앨범','즐겨찾는 노래','플레이리스트','탐색','홈'][tab]
}
// Navigation button history is independent of the editor's numbered tabs.
// Reuse its cache invalidation when the user replaces the catalog or layout.
let searchOrigin='home';
function visitMusic(key){
 const current=musicDestination(),shelf=$('shelf');
 if(key==='search'&&current!=='search')searchOrigin=current;
 if(current===key){
  if((!inside&&key==='home')||inside?.hub===key){
   pendingShelf=null;shelf.scrollTo({top:0,behavior:quietMotion()?'instant':'smooth'});return
  }
  librarySlots.delete('music:'+key);musicGo(key);fadeShelf();return
 }
 const saved=liveShelf(librarySlots.get('music:'+key));
 librarySlots.set('music:'+current,snapshotShelf());
 closeSide();closeSheet();pendingShelf=null;awayScroll=null;searchListReturn=null;
 const page=saved?.inside;
 if(saved&&(!page?.ids||page.feed||lists.includes(page)||
    page.originTab===key&&page.parent&&page.ids.some(k=>inShelf(lookup(k))))&&
    (!page?.curated||Object.prototype.hasOwnProperty.call(mixNames,page.curated))&&
    (!page?.discovery||['chart','genre','tag'].includes(page.discovery))){
  restoreShelf(saved);
 }else musicGo(key);
 fadeShelf();
}
function fadeShelf(){
 const shelf=$('shelf');
 shelf._reveal?.cancel();
 if(!musicLayout()||quietMotion()||document.hidden||$('library').hidden)return;
 shelf._reveal=shelf.animate([{opacity:.24},{opacity:1}],motionTiming(180))
}
// Keep the selected destination independent from each touch. The browser's
// normal click remains the only event which commits navigation.
function initNavPress(nav){
 const active=new Map(),fading=new Set();
 let tip=null,tipOwner=null;
 const removeTip=()=>{tip?.remove();tip=tipOwner=null};
 function finish(id,immediate=false){
  const item=active.get(id);if(!item)return;
  clearTimeout(item.hold);active.delete(id);
  if(tipOwner===item)removeTip();
  const dot=item.dot;
  if(immediate||quietMotion()||document.hidden){dot.remove();return}
  if(fading.size>=5){const first=fading.values().next().value;first.remove();fading.delete(first)}
  fading.add(dot);
  const fx=dot.animate([{opacity:1},{opacity:0}],{duration:175,fill:'forwards',easing:'ease-out'});
  fx.oncancel=fx.onfinish=()=>{fading.delete(dot);dot.remove()}
 }
 function clear(){
  for(const id of active.keys())finish(id,true);
  for(const d of fading)d.remove();fading.clear();removeTip()
 }
 function showTip(item){
  if(!item.button.isConnected||!item.button.offsetWidth)return;
  removeTip();tipOwner=item;
  const b=item.button.getBoundingClientRect();
  tip=node('div','tabHint',item.button.getAttribute('aria-label'));
  tip.setAttribute('aria-hidden','true');document.body.append(tip);
  tip.style.left=clamp(b.left+(b.width-tip.offsetWidth)/2,6,innerWidth-tip.offsetWidth-6)+'px';
  const bounds=nav.getBoundingClientRect(),m=$('mini').getBoundingClientRect();
  const edge=m.height&&m.bottom<=bounds.top+2?m.top:bounds.top;
  tip.style.top=(edge>=tip.offsetHeight+8?edge-tip.offsetHeight-6:bounds.bottom+6)+'px'
 }
 function start(button,id){
  finish(id,true);removeTip();
  for(const it of active.values())clearTimeout(it.hold);
  const box=nav.getBoundingClientRect(),target=button.getBoundingClientRect();
  const size=Math.min(box.height*1.5,target.width*1.33);
  const dot=node('i','navPress'+(button.classList.contains('chosen')?' currentPress':''));
  dot.setAttribute('aria-hidden','true');
  Object.assign(dot.style,{width:size+'px',height:size+'px',left:(target.left-box.left-nav.clientLeft+(target.width-size)/2)+'px',top:(target.top-box.top-nav.clientTop+(target.height-size)/2)+'px'});
  const item={button,dot};active.set(id,item);nav.append(dot);
  if(!quietMotion())dot.animate([{transform:'scale(.32)'},{transform:'scale(1)'}],{duration:205,easing:'cubic-bezier(.16,.73,.23,1)'});
  item.hold=setTimeout(()=>{if(active.get(id)===item)showTip(item)},510)
 }
 nav.addEventListener('pointerdown',e=>{
  const b=e.target.closest('button[id^="dest-"]');
  if(b&&e.button===0)start(b,e.pointerId)
 });
 nav.addEventListener('pointermove',e=>{
  const item=active.get(e.pointerId);if(!item)return;
  const b=item.button.getBoundingClientRect();
  if(e.clientX<b.left-6||e.clientX>b.right+6||e.clientY<b.top-8||e.clientY>b.bottom+8)finish(e.pointerId)
 });
 for(const event of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(event,e=>finish(e.pointerId,event==='pointercancel'),true);
 nav.addEventListener('keydown',e=>{
  if(!e.repeat&&['Enter',' '].includes(e.key)&&e.target.matches('button[id^="dest-"]'))start(e.target,e.key)
 });
 window.addEventListener('keyup',e=>finish(e.key));
 nav.addEventListener('focusout',()=>{for(const id of active.keys())if(typeof id==='string')finish(id)});
 for(const event of ['resize','blur'])window.addEventListener(event,clear);
 document.addEventListener('visibilitychange',clear);
 nav.clearPress=clear
}

function initMiniMenu(){
 const mini=$('miniOpen');
 let held=null,block=false;
 function reset(){clearTimeout(held?.timer);held=null}
 function show(){
  reset();
  if(!musicLayout()||!mini.offsetWidth||$('miniMore').offsetWidth||!song||block)return;
  block=true;miniTools()
 }
 mini.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  reset();block=false;
  if(musicLayout()&&!$('miniMore').offsetWidth)held={id:e.pointerId,x:e.clientX,y:e.clientY,timer:setTimeout(show,520)}
 });
 mini.addEventListener('pointermove',e=>{
  if(held?.id===e.pointerId&&Math.hypot(e.clientX-held.x,e.clientY-held.y)>7)reset();
  if(block&&e.isPrimary)e.stopImmediatePropagation()
 },true);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,e=>{
  if(held?.id===e.pointerId)reset()
 },true);
 for(const type of ['resize','blur'])window.addEventListener(type,reset);
 document.addEventListener('visibilitychange',reset);
 mini.addEventListener('click',e=>{
  if(block&&e.detail){e.preventDefault();e.stopImmediatePropagation()}
  block=false
 },true);
 mini.addEventListener('contextmenu',e=>{
  if(!musicLayout()||$('miniMore').offsetWidth)return;
  e.preventDefault();
  if(held||e.button===2){block=false;show()}
 });
 mini.addEventListener('keydown',e=>{
  if(!musicLayout()||$('miniMore').offsetWidth)return;
  if(e.key==='ContextMenu'||e.key==='F10'&&e.shiftKey){e.preventDefault();block=false;show()}
 })
}
function musicGo(section){
 closeSide();closeSheet();
 if(section==='search'){
  if(!inside&&tab===0&&!$('searchbox').hidden){$('query').focus();return}
  goTab(0);$('searchbox').hidden=false;renderLibrary();return
 }
 if(section==='home'){goTab(5);return}
 clearTimeout(searchTimer);searchListReturn=null;pendingShelf=null;awayScroll=null;
 tab=5;inside={hub:section,name:musicPages[section]};
 $('query').value='';$('searchbox').hidden=true;renderLibrary();
 send('statistics')
}
function musicBack(){
 if(!$('searchbox').hidden){$('clear').click();return}
 if(inside&&!inside.hub){exitDetail();return}
 if(!inside&&searchCategory){restoreShelf(searchCategory);return}
 if(musicDestination()==='library'&&!inside)musicGo('library');
 else musicGo('home')
}
function changeShell(){
 const classic=musicLayout();
 if(!store('prefs',{...prefs,editorLayout:classic,split:classic}))return;
 prefs.editorLayout=classic;prefs.split=classic;
 closeSide();closeSheet();librarySlots.clear();wideLibrary=false;
 if(listening)setListening(false);
 view='library';goTab(classic?0:5);applyPrefs();renderLibrary();savePlace()
}
function musicMenu(){
 const box=sheet('더 보기','musicMenu');
 if(inside?.detail){
  const t=lookup(inside.ref);
  if(t)action(box,inside.detail==='album'?'앨범 메뉴':'아티스트 메뉴','album',()=>collectionMenu(t,inside.detail))
 }
 action(box,'음악 추가','add',addMenu);
 if(tab===0&&!inside&&$('searchbox').hidden)action(box,'노래 필터','filter',filterMenu);
 if(tracks.some(t=>!isDemo(t)))action(box,showDemos?'내 음악으로 돌아가기':'데모 음악 보기','note',()=>switchLibrary(!showDemos));
 action(box,'보관함 정리','folder',organizer);
 action(box,'카테고리 편집','pick',musicCategoriesPanel);
 action(box,'홈 고정 항목 편집','pin',pinEditor);
 action(box,'탐색 분류 편집','list',categoryEditor);
 action(box,'날짜별 감상 기록','clock',dayPanel);
 action(box,'내 음악 차트','wave',()=>{chartPanel();send('statistics')});
 if(!$('libraryWidth').hidden)action(box,splitView()?'보관함 넓게 보기':'분할 화면으로','columns',()=>{closeSheet();$('libraryWidth').click()});
 action(box,'설정','settings',settings)
}
function initMusic(){
 bindShelfUpdates();
 const nav=$('musicNav');$('query').addEventListener('focus',searchSuggestions);
 const menu=iconBtn('hamburger','사이드바 열기',showSide);menu.id='musicSide';nav.append(menu);
 for(const [k,title] of Object.entries(musicPages)){
  const ico={home:'navHome',fresh:'navTiles',radio:'navAir',library:'navLibrary',search:'navFind'}[k];
  const b=btn('',()=>visitMusic(k),ico);b.id='dest-'+k;b.setAttribute('aria-label',title);
  b.append(node('span','',title));nav.append(b)
 }
 initNavPress(nav);initMiniMenu();
 click('musicBack',musicBack);click('musicNew',()=>createList(null));
 click('musicMore',()=>{
  if(inside?.curated)return curatedMenu();
  if(listBrowser())return listCommands();
  if(inPlaylist())return listMenu(inside);
  if(!inside&&[0,1,2].includes(tab)&&$('searchbox').hidden)return shelfOrderPanel(tab===1?'albums':'songs');
  const t=inside?.detail&&lookup(inside.ref);
  if(t)return collectionMenu(t,inside.detail);
  musicMenu()
 });
 const loupe=node('i');loupe.id='musicSearchIcon';loupe.append(svg('search'));$('query').before(loupe);
 click('musicQuick',()=>{
  if(listBrowser())return listFilterPanel();
  if(inPlaylist())return $('find').click();
  if(inside?.detail==='album'&&detailLayout())return shareSummary('album',lookup(inside.ref));
  if(!inside&&tab===2)return shelfOrderPanel('songs');
  if(inside?.detail==='artist'&&lookup(inside.ref))return toggleArtistStar(lookup(inside.ref));
  if(artistBrowse())return $('artistOnly').click();
  if(inside?.detail||inside?.facet){$('find').click()}
  else if(tab===0&&!inside)filterMenu();
  else if(tab===1&&!inside)albumFilterPanel();
  else if(inside?.hub==='library')musicCategoriesPanel();
  else addMenu()
 });
 click('localClear',()=>{$('localQuery').value='';$('query').value='';renderLibrary();$('localQuery').focus()});
 $('localQuery').oninput=()=>{$('query').value=$('localQuery').value;$('query').oninput()};
 $('localQuery').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){rememberTerm(e.target.value);e.target.blur();renderLibrary()}}
}
function musicChrome(){
 const lib=$('library'),on=musicLayout();
 icon($('musicBack'),on&&inside?.detail==='album'?'albumBack':'left');
 if(on&&view==='library'&&!splitView())document.documentElement.style.backgroundColor=document.body.classList.contains('dark')?'#11121a':'#ffffff';
 if(!on){delete lib.dataset.surface;return}
 const key=musicDestination(),title=musicTitle();
 const simple=!inside&&(tab===0||tab===1||tab===2)&&$('searchbox').hidden;
 lib.dataset.surface=artistBrowse()?'artists':inside?.curated?'curated':inside?.hub||(inside?.detail|| (simple?'songs':!inside&&(key==='home'||key==='search')?key:'other'));
 for(const k of Object.keys(musicPages)){
  const el=$('dest-'+k);el.classList.toggle('chosen',key===k);
  if(key===k)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')
 }
 $('musicHeading').textContent=key==='library'||!inside&&searchCategory||inside?.detail||inside?.curated||inside?.ids||inside?.rule||inside?.advanced||inside?.facet?title:musicPages[key];
 $('musicBack').hidden=!inside?.originTab&&!playlistParent()&&!searchCategory&&(key==='home'||key==='search'&&!inside?.discovery);
 const quick=$('musicQuick');
 quick.querySelector('.art')?.remove();
 quick.hidden=!(simple||inside?.facet||inside?.detail||inside?.hub==='library'||key==='home'&&!inside);
 icon(quick,inside?.detail||inside?.facet?'search':tab===0?'filter':tab===1?'sort':inside?.hub==='library'?'pick':'add',
  inside?.detail||inside?.facet?'현재 화면에서 검색':tab===0?'노래 필터':tab===1?'정렬':inside?.hub==='library'?'분류 편집':'음악 추가');
 quick.classList.toggle('enabled',simple&&tab===0&&songFilter!=='all');
 quick.removeAttribute('aria-pressed');
 const browse=artistBrowse(),artist=inside?.detail==='artist'&&lookup(inside.ref);
 if(browse||artist){
  const marked=browse?!!inside.favorites:starred(artist);
  icon(quick,'star',browse?(marked?'모든 아티스트':'즐겨찾는 아티스트'):(marked?'즐겨찾기 해제':'즐겨찾기 추가'));
  quick.setAttribute('aria-pressed',marked)
 }
 if(inside?.detail==='album'&&detailLayout())icon(quick,'share','앨범 정보 공유');
 if(inPlaylist()){quick.hidden=false;icon(quick,'search','목록 검색')}
 if(simple&&tab===2)icon(quick,'sort','정렬 기준');
 if(simple&&tab===1){
  icon(quick,'filter','앨범 필터');quick.classList.toggle('enabled',albumFavoriteOnly)
 }
 const listsPage=listBrowser();
 $('musicNew').hidden=!listsPage;
 if(listsPage){
  lib.dataset.surface='playlists';quick.hidden=false;
  icon(quick,'filter','필터 기준');quick.classList.toggle('enabled',listScope!=='all')
 }
 if(inside?.curated)lib.dataset.surface='curated';
 const find=simple||(browse||listsPage||isMixPage())&&$('searchbox').hidden;
 $('localFind').hidden=!find;
 if(find){
  const q=$('localQuery');q.placeholder=browse?'이름 또는 초성으로 검색':isMixPage()?'목록에서 검색':title+' 중에서 검색';q.setAttribute('aria-label',q.placeholder);
  if(q.value!==$('query').value)q.value=$('query').value;
  $('localClear').hidden=!q.value
 }
}
function coverPic(t,large=false){
 const pic=node('i');art(pic,t);
 if(large&&t.cover&&(!isDemo(t)||t.custom))pic.style.backgroundImage='url("art/'+t.id+'?v='+t.cover+'")';
 return pic
}
function musicSection(root,title,kind,open){
 const section=node('section','musicSection '+kind),h=node('h2'),rail=node('div','musicRail homeRail');
 if(open){const b=btn(title,open);b.append(svg('right'));h.append(b)}else h.textContent=title;
 rail.dataset.rail=kind+'|'+title;
 section.append(h,rail);root.append(section);return rail
}
function musicCard(rail,t,name,caption,open,menu,large=false,eyebrow=''){
 const b=btn('',open,null,'musicTile'),pic=coverPic(t,large);
 const copy=desc(name,caption);if(eyebrow)copy.prepend(node('span','eyebrow',eyebrow));
 b.append(pic,copy);b.holdMenu=menu;
 if(tab===5&&!inside&&musicLayout()){
  // Keep the snap area fixed while the button scales under a finger.
  const slot=node('div','homeSlot');slot.append(b);rail.append(slot)
 }else rail.append(b);
 return b
}
function musicAlbums(root,title,items,style="squares"){
 if(!items.length)return;
 const rail=musicSection(root,title,style,()=>goTab(1));
 for(const t of items)musicCard(rail,t,t.album,t.artist,()=>openDetail(t,'album'),()=>collectionMenu(t,'album'))
}
function musicSongs(root,title,items,more,resolve=()=>items){
 if(!items.length)return;
 const rail=musicSection(root,title,'squares',more||(()=>openMusicList(title,items)));
 for(const t of items.slice(0,24))musicCard(rail,t,t.title,t.artist,()=>startTrack(t,resolve()),()=>trackMenu(t))
}
// Persist the collection query, never a snapshot of its song ids.
function validFeed(key,source){
 if(source?.curated==='replay')return key==='replay';
 if(source?.discovery)return ['all','count','ms'].includes(key);
 if(source?.hub==='fresh')return ['newest','unplayed'].includes(key);
 return source?.hub==='radio'&&['station','stationGenre','radioAll','radioLiked','radioTop','radioNew'].includes(key)
}
function liveFeed(page){
 const source=page.parent?.inside;
 if(!validFeed(page.feed,source))return [];
 if(page.feed==='replay'){
  if(!replayRows)return [];
  const report=replayData(replayRows,collection,source.period);
  page.name='리플레이 · '+periodLabel(report.period);
  return report.songs.map(s=>s.t)
 }
 if(source.discovery)return sortedRanking(browseSongs(source),page.feed);
 if(page.feed==='newest')return collection.slice(-50).reverse();
 if(page.feed==='unplayed')return collection.filter(t=>!latestStats['count.'+t.id]).reverse();
 const available=collection.filter(t=>!t.missing);
 switch(page.feed){
  case 'stationGenre':return available.filter(t=>genreLabel(t)===page.name);
  case 'station':return stationGroups(available).stations.find(([name])=>page.name===name)?.[1]||[];
  case 'radioLiked':return available.filter(t=>starred(t)||likedRecording(t.id)).map(favoriteVersion);
  case 'radioTop':return chartItems('count').filter(t=>!t.missing);
  case 'radioNew':return available.slice(-50).reverse();
  default:return available
 }
}
function openMusicList(name,items,metric='all'){
 const parent=snapshotShelf(),originTab=musicDestination();
 const feed=parent.inside?.curated==='replay'?'replay':parent.inside?.discovery?metric:
  parent.inside?.hub==='fresh'?(metric==='newest'||name==='최근 추가된 노래'?'newest':'unplayed'):
  parent.inside?.hub==='radio'?metric:null;
 tab=4;inside={name,ids:ids(items),parent,originTab,feed};
 $('query').value='';$('searchbox').hidden=true;renderLibrary()
}
function musicPins(root){
 const pins=pinnedItems();if(!pins.length)return;
 const rail=musicSection(root,'고정한 항목','squares pinCovers',pinEditor);
 for(const p of pins){
  const b=btn('',p.open,null,'musicTile'),pic=node('i');if(p.list)listPicture(pic,p.list);else art(pic,p.t);
  b.append(pic,desc(p.name,''));b.holdMenu=p.menu;rail.append(b)
 }
}
function musicLibrary(root,albums){
 musicPins(root);
 const rows=node('div','libraryRows');root.append(rows);
 for(const [k,name,iconName,run] of musicRows()){
  if(prefs.musicHidden?.includes(k))continue;
  const b=btn(name,run,iconName);rows.append(b)
 }
 musicAlbums(root,'최근 추가된 항목',albums,detailLayout()?'squares recentlyAdded':'squares')
}
function musicRadio(root,available){
 if(detailLayout())return localStations(root,available);
 const play=items=>{
  const t=items[Math.floor(Math.random()*items.length)];
  if(t)startTrack(t,items,true)
 };
 const stations=[['내 음악 스테이션',available],['즐겨찾기 스테이션',available.filter(t=>starred(t)||likedRecording(t.id)).map(favoriteVersion)],
  ['다시 듣기',chartItems('count').filter(t=>!t.missing)],['최근 추가된 음악',available.slice(-50).reverse()]];
 const rail=musicSection(root,'나의 스테이션','features');
 for(const [name,items] of stations){
  if(!items.length)continue;
  const t=items[stations.findIndex(a=>a[0]===name)%items.length],b=musicCard(rail,t,name,items.length+'곡',()=>play(items),()=>openMusicList(name,items,['radioAll','radioLiked','radioTop','radioNew'][stations.findIndex(a=>a[0]===name)]),true,'임의 재생');
  b.classList.add('station');b.append(svg('air'))
 }
 const groups=new Map();
 for(const t of available){const key=genreLabel(t);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(t)}
 const grid=musicSection(root,'장르별 스테이션','genres');
 for(const [name,items] of groups)musicCard(grid,items[0],name,items.length+'곡',()=>play(items),()=>openMusicList(name,items,'stationGenre'));
 root.append(node('p','localNote','이 기기에 저장된 곡을 임의 순서로 재생합니다.'))
}
// Keep the home page local. Reserve the first slots for distinct records.
function homeFeatures(root,playable,favorite,recent,ranked,reverse){
 const rail=musicSection(root,'인기 추천곡','features'),used=new Set(),albums=new Set();
 function pick(t,tag){
  if(t.missing||used.has(recordingId(t.id))||used.size>=12)return;
  used.add(recordingId(t.id));albums.add(albumKey(t));
  musicCard(rail,t,t.title,t.artist,()=>startTrack(t,playable),()=>trackMenu(t),true,tag)
 }
 for(const [tag,items] of [['즐겨찾는 음악',favorite],['다시 듣기',recent],['자주 듣는 곡',ranked],['최근 추가',reverse]]){
  const t=items.find(t=>!t.missing&&!used.has(recordingId(t.id))&&!albums.has(albumKey(t)));
  if(t)pick(t,tag)
 }
 for(const t of playable){
  if(used.size>=12)break;
  if(!albums.has(albumKey(t)))pick(t,'내 보관함')
 }
 for(const t of playable){
  if(used.size>=12)break;
  pick(t,'내 보관함')
 }
}
function homeRecent(root,recent){
 if(!recent.length)return;
 const rail=musicSection(root,'최근 재생한 음악','squares recentAlbums',openRecentPlays);
 rail.parentElement.querySelector('h2 button').setAttribute('aria-label','최근 재생한 음악 · 전체 곡 기록 보기');
 const seen=new Set(),available=new Map();
 for(const t of collection)if(!t.missing)available.set(albumKey(t),t);
 for(const played of recent){
  const key=albumKey(played),t=played.missing?available.get(key)||played:played;
  if(seen.has(key))continue;
  seen.add(key);
  const subtitle=t.missing?'다시 연결 필요 · '+t.artist:t.artist;
  const card=musicCard(rail,t,t.album||'앨범 정보 없음',subtitle,()=>openDetail(t,'album'),()=>collectionMenu(t,'album'),true);
  card.setAttribute('aria-label',[t.album||'앨범 정보 없음',subtitle,'앨범 열기'].filter(Boolean).join(' · '));
  if(seen.size>=24)break
 }
}
function openRecentPlays(){
 const box=sheet('최근 재생한 음악','recentPlays');
 box.append(node('p','', '재생 기록을 읽고 있습니다.'));
 send('dayLog')
}
function showRecentPlays(rows){
 if(sheetType!=='recentPlays')return;
 const box=$('content'),allowed=new Map(collection.map(t=>[t.id,t]));
 const top=box.scrollTop,shown=box.querySelectorAll('.recentPlays .dayEntry').length;
 const entries=[],seen=new Set(),queueItems=[];
 function add(t,date,at){
  entries.push({t,date,at});
  const ref=recordingId(t.id);if(!seen.has(ref)){seen.add(ref);queueItems.push(t)}
 }
 // The native log is newest first. Preserve repeated plays, including in the same minute.
 for(const row of rows){
  if(typeof row!=='string'||!/^\d{4}-\d\d-\d\d \d\d:\d\d /.test(row))continue;
  const t=historyTrack(row.slice(17),allowed);
  if(t)add(t,row.slice(0,10),row.slice(11,16))
 }
 // A track can predate the bounded event log. Do not invent individual events.
 const times=new Map();
 for(const t of collection){
  const ms=Number(latestStats['last.'+t.id]);
  if(!seen.has(t.id)&&ms>0&&ms<=8640000000000000)times.set(t,ms)
 }
 const older=[...times.keys()].sort((a,b)=>times.get(b)-times.get(a));
 const list=node('div','dayRows recentPlays');
 box.replaceChildren(list);
 if(!entries.length&&!older.length){list.append(node('p','empty','아직 재생 기록이 없습니다.'));return}
 const summary=node('p','recentCount',entries.length?'재생 '+entries.length.toLocaleString('ko-KR')+'회 · '+seen.size.toLocaleString('ko-KR')+'곡':'이전 재생 통계');
 list.append(summary);
 let index=0,date='';
 function more(){
  const total=entries.length+older.length,end=Math.min(total,index+(index?60:Math.max(60,shown)));
  while(index<end){
   const old=index>=entries.length,t=old?older[index-entries.length]:entries[index].t;
   const group=old?'이전 기록 · 곡별 마지막 재생':entries[index].date;
   if(group!==date){date=group;list.append(node('h3','',date))}
   const at=old?new Date(times.get(t)).toLocaleString('ko-KR',{year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):entries[index].at;
   const b=btn('',()=>startTrack(t,old?older:queueItems),null,'dayEntry');
   b.append(coverPic(t),desc(t.title,t.missing?'다시 연결 필요 · '+t.artist:t.artist),node('time','',at));
   if(t.missing)b.setAttribute('aria-label',t.title+' · 다시 연결 · '+at);
   list.append(b);index++
  }
  if(index<total){
   const next=action(list,'기록 더 보기','down',()=>{next.remove();more()})
  }
 }
 more();box.scrollTop=top
}
// Coalesce native replies while a card is held or a scroll is settling.
const shelfTouches=new Set();
let shelfDirty=false,shelfIdle=0,catalogDirty=false;
function bindShelfUpdates(){
 const shelf=$('shelf');
 function settle(){
  clearTimeout(shelfIdle);
  shelfIdle=setTimeout(()=>{shelfIdle=0;flushShelfUpdates()},130)
 }
 shelf.addEventListener('pointerdown',e=>shelfTouches.add(e.pointerId),true);
 const end=e=>{if(shelfTouches.delete(e.pointerId))settle()};
 window.addEventListener('pointerup',end,true);
 window.addEventListener('pointercancel',end,true);
 const reset=()=>{shelfTouches.clear();settle()};
 window.addEventListener('blur',reset);
 document.addEventListener('visibilitychange',reset);
 shelf.addEventListener('scroll',()=>{if(shelfTouches.size||shelfIdle)settle()},true)
}
function requestShelfUpdate(full=false){
 shelfDirty=true;catalogDirty=catalogDirty||full;flushShelfUpdates()
}
function flushShelfUpdates(){
 if(!shelfDirty||shelfTouches.size||shelfIdle||$('library').hidden)return;
 shelfDirty=false;
 if(!catalogDirty&&musicLayout()&&tab===5&&!inside)return refreshHomeSections();
 renderLibrary(true)
}
function refreshHomeSections(){
 const shelf=$('shelf'),top=shelf.scrollTop,next=node('div');
 storedRails=railPositions();
 musicLanding(next,0,true);
 // Preserve unchanged sections and their native scroll containers.
 const key=el=>el.querySelector('.musicRail')?.dataset.rail||el.className;
 const prev=new Map(Array.from(shelf.children,el=>[key(el),el]));
 let cursor=shelf.firstElementChild;
 for(const candidate of Array.from(next.children)){
  const old=prev.get(key(candidate));
  const keep=old&&old.isEqualNode(candidate)&&!candidate.classList.contains('localChart');
  const item=keep?old:candidate;
  if(item!==cursor)shelf.insertBefore(item,cursor);
  cursor=item.nextElementSibling
 }
 while(cursor){const drop=cursor;cursor=cursor.nextElementSibling;drop.remove()}
 restoreRails(storedRails);shelf.scrollTop=top;settleShelf()
}
function refreshQuickCover(){
 if(!musicLayout()||tab!==5||inside||!detailLayout())return;
 const quick=$('musicQuick'),cover=collection.find(t=>sameRecording(t.id,id)&&!t.missing)||collection.find(t=>!t.missing);
 quick.querySelector('.art')?.remove();
 if(!cover)return;
 const picture=coverPic(cover);
 picture.setAttribute('aria-hidden','true');quick.prepend(picture)
}
function rankedSongs(){return chartItems('count').filter(t=>!t.missing)}
function musicLanding(root,top,statsOnly=false){
 const key=inside?.hub||'home';root.className='musicLanding';$('bar').hidden=true;
 const reverse=collection.slice().reverse(),albums=[],seen=new Set();
 for(const t of reverse){
  const k=albumKey(t);if(!seen.has(k)){seen.add(k);albums.push(t)}
  if(albums.length>=30)break
 }
 const playable=collection.filter(t=>!t.missing);
 if(!statsOnly&&key==='home')refreshQuickCover();
 if(key==='library')musicLibrary(root,albums);
 else if(key==='radio'&&playable.length)musicRadio(root,playable);
 else if(key==='fresh'&&albums.length&&detailLayout())releaseStories(root,albums,reverse);
 else if(key==='fresh'&&albums.length){
  const rail=musicSection(root,'최근 추가된 앨범','banners');
  for(const t of albums.slice(0,9))musicCard(rail,t,t.album,t.artist,()=>openDetail(t,'album'),()=>collectionMenu(t,'album'),true,'새로운 음악');
  musicSongs(root,'최근 추가된 노래',reverse.slice(0,50));
  musicSongs(root,'아직 듣지 않은 곡',reverse.filter(t=>!latestStats['count.'+t.id]));
  chartStrip(root)
 }else if(playable.length){
  const recent=smartGroups(collection,latestStats)[0][1],ranked=rankedSongs();
  const favorite=playable.filter(t=>likedRecording(t.id)||starred(t)).map(favoriteVersion);
  homeFeatures(root,playable,favorite,recent,ranked,reverse);
  homeRecent(root,recent);
  if(detailLayout())mixRail(root,playable);
  musicAlbums(root,'최근 추가된 앨범',albums);
  musicSongs(root,'즐겨찾는 노래',favoriteSongs(collection),()=>openCurated('favorites'));
  musicSongs(root,'자주 듣는 음악',ranked,()=>chartPanel(),rankedSongs);
  musicPins(root);chartStrip(root)
 }else if(key==='home')homeRecent(root,smartGroups(collection,latestStats)[0][1]);
 if(!playable.length||collection.every(isDemo)){
  const b=btn(collection.length?'기기에서 음악 추가':'음악 추가',addMenu,'add','musicImport');root.append(b)
 }
 root.scrollTop=top
}
function musicBrowse(root,items){
 root.className='musicLanding browseMusic';const grid=musicSection(root,'둘러보기','genres');
 const colors=['#db1349','#f14e30','#7e41bb','#126ecf','#a57b02','#117764','#ed435d','#6370bb','#047ba0','#8d2167','#417340','#896345'];
 let i=0;
 function tile(title,t,open){
  const b=btn('',open,null,'browseTile');b.style.setProperty('--hue',colors[i++%colors.length]);
  if(t)b.append(coverPic(t));b.append(node('b','',title));grid.append(b)
 }
 const artAt=i=>items[i%items.length];
 tile('라디오',artAt(1),()=>musicGo('radio'));tile('차트',artAt(3),()=>openBrowsePage('chart','차트'));
 tile('아티스트',artAt(2),()=>openFacet('artist','아티스트'));tile('앨범',artAt(0),()=>openSearchCategory(1));
 tile('플레이리스트',artAt(4),()=>openSearchCategory(3));tile('즐겨찾기',artAt(5),()=>openSearchCategory(2));
 for(const [k,name] of [['recent','최근 추가'],['linked','가사 있음'],['absent','가사 없음'],['folder','폴더'],['genre','장르']])tile(name,artAt(i),()=>openFacet(k,name));
 const genres=groupLibrary(items.filter(t=>t.genre),genreLabel);
 for(const g of genres.slice(0,60))tile(g.label,g.first,()=>openBrowsePage('genre',g.label,g.label));
 const tags=new Map();
 for(const t of items)for(const label of recordingLabels(t.id)?.tags||[]){
  if(tags.size<60&&!tags.has(normalizeTerm(label)))tags.set(normalizeTerm(label),{label,t})
 }
 for(const {label,t} of tags.values())tile('#'+label,t,()=>openBrowsePage('tag','#'+label,label))
}

// The category list belongs to the music library, independent of the editor tabs.
const musicCategories=[
 ['list','플레이리스트','playlist',()=>goTab(3)],['artist','아티스트','mic',()=>openFacet('artist','아티스트')],
 ['album','앨범','stack',()=>goTab(1)],['song','노래','note',()=>goTab(0)],['picks','나만을 위한 추천','wave',()=>openCurated('picks')],['star','즐겨찾는 노래','star',()=>openCurated('favorites')],
 ['folder','폴더','folder',()=>openFacet('folder','폴더')],['genre','장르','books',()=>openFacet('genre','장르')],
 ['explore','탐색','search',()=>goTab(4)]
];
function validMusicLibrary(p){
 const key=k=>musicCategories.some(r=>r[0]===k);
 return (p.musicOrder===undefined||uniqueArray(p.musicOrder,key)&&(p.musicOrder.length===musicCategories.length||p.musicOrder.length===musicCategories.length-1&&!p.musicOrder.includes("picks")))
  &&(p.musicHidden===undefined||uniqueArray(p.musicHidden,k=>key(k)&&k!=='song'))
}
function musicRows(){
 const order=prefs.musicOrder?.slice()||musicCategories.map(r=>r[0]);
 if(!order.includes("picks"))order.push("picks");
 return order.map(k=>musicCategories.find(row=>row[0]===k)).filter(Boolean)
}
function musicCategoriesPanel(){
 const box=sheet('카테고리 편집','tabEdit'),holder=node('div','navEditor');
 box.append(node('p','','보관함에서 볼 항목을 선택하고 손잡이를 끌어 순서를 바꾸세요. 노래는 항상 표시됩니다.'),holder);
 function update(fields){
  if(!store('prefs',{...prefs,...fields}))return;
  Object.assign(prefs,fields);draw();renderLibrary(true)
 }
 function draw(){
  const order=musicRows().map(r=>r[0]),hidden=prefs.musicHidden||[];holder.replaceChildren();
  musicRows().forEach(([k,name],i)=>{
   const line=node('div','row'),off=hidden.includes(k);
   const toggle=btn(name,()=>update({musicHidden:off?hidden.filter(x=>x!==k):hidden.concat(k)}),off?'add':'check','navSwitch'+(off?'':' on'));
   toggle.disabled=k==='song';toggle.setAttribute('aria-pressed',!off);
   const shift=to=>update({musicOrder:moveItem(order,i,to)});
   line.append(toggle,moveGrip(name,i,shift));
   for(const d of [-1,1]){
    const b=iconBtn(d<0?'up':'down',name+(d<0?' 위로':' 아래로'),()=>shift(i+d));
    b.disabled=i+d<0||i+d>=order.length;line.append(b)
   }
   holder.append(line)
  })
 }
 draw();action(box,'기본 순서로 복원','undo',()=>update({musicHidden:[],musicOrder:musicCategories.map(r=>r[0])}))
}
function updateSystemBars(){
 const light=($('shade').classList.contains('settingView')||(musicLayout()&&!splitView()&&view==='library'))&&!document.body.classList.contains('dark');
 document.documentElement.style.backgroundColor=light?'#ffffff':'#11121a';
 send('screen',{value:!!prefs.screen&&(splitView()||view==='player'),light})
}

