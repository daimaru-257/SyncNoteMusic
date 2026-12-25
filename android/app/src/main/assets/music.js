'use strict';
// Reuse the catalog, selection, queue, search and history of the editor layout.
const musicLayout=()=>!prefs.editorLayout;
const musicPages={home:'홈',fresh:'새로운 음악',radio:'라디오',library:'보관함',search:'검색'};
function musicDestination(){
 if(inside?.originTab)return inside.originTab;
 if(inside?.discovery)return 'search';
 if(tab===0&&!inside&&!$('searchbox').hidden)return 'search';
 return inside?.hub||(tab===5&&!inside?'home':'library')
}
function musicTitle(){
 if(inside?.curated)return inside.curated==='picks'?'나만을 위한 추천':inside.curated==='replay'?'리플레이':'플레이리스트';
 if(inside?.hub)return musicPages[inside.hub];
 if(inside?.detail)return inside.detail==='artist'?'아티스트':'앨범';
 if(inside?.facet)return inside.name;
 if(inside?.ids||inside?.rule)return '플레이리스트';
 return ['노래','앨범','즐겨찾는 노래','플레이리스트','탐색','홈'][tab]
}
// Navigation button history is independent of the editor's numbered tabs.
// Reuse its cache invalidation when the user replaces the catalog or layout.
function visitMusic(key){
 const current=musicDestination(),shelf=$('shelf'),nav=$('musicNav');
 const before=nav.querySelector('.selectionGlide,.chosen')?.getBoundingClientRect();
 if(current===key){
  if((!inside&&key==='home')||inside?.hub===key){
   pendingShelf=null;shelf.scrollTo({top:0,behavior:quietMotion()?'instant':'smooth'});return
  }
  librarySlots.delete('music:'+key);musicGo(key);fadeShelf();return
 }
 const saved=librarySlots.get('music:'+key);
 librarySlots.set('music:'+current,snapshotShelf());
 closeSide();closeSheet();pendingShelf=null;awayScroll=null;searchListReturn=null;
 const page=saved?.inside;
 if(saved&&(!page?.detail||lookup(page.ref))&&(!page?.ids||lists.includes(page)||
    page.originTab===key&&page.parent&&page.ids.some(k=>inShelf(lookup(k))))&&
    (!page?.curated||Object.prototype.hasOwnProperty.call(mixNames,page.curated))&&
    (!page?.discovery||['chart','genre','tag'].includes(page.discovery))){
  restoreShelf(saved);
  if(page?.curated)refreshCurated(page.curated);
  else if(page?.discovery)send('statistics');
 }else musicGo(key);
 fadeShelf();moveSelection(nav,before);
}
function fadeShelf(){
 const shelf=$('shelf');
 shelf._reveal?.cancel();
 if(!musicLayout()||quietMotion()||document.hidden||$('library').hidden)return;
 shelf._reveal=shelf.animate([{opacity:.24},{opacity:1}],motionTiming(180))
}
function moveSelection(nav,before){
 nav._slide?.cancel();nav.querySelector('.selectionGlide')?.remove();nav.classList.remove('sliding');
 if(!before?.width||quietMotion()||document.hidden)return;
 const chosen=nav.querySelector('.chosen'),after=chosen.getBoundingClientRect();
 if(!after.width)return;
 const chip=node('i','selectionGlide');chip.setAttribute('aria-hidden','true');
 Object.assign(chip.style,{left:chosen.offsetLeft+'px',top:chosen.offsetTop+'px',width:after.width+'px',height:after.height+'px'});
 nav.prepend(chip);nav.classList.add('sliding');
 const anim=nav._slide=chip.animate([{transform:'translateX('+(before.left-after.left)+'px) scaleX('+before.width/after.width+')'},{transform:'none'}],motionTiming(250));
 anim.onfinish=anim.oncancel=()=>{chip.remove();if(nav._slide===anim)nav.classList.remove('sliding')};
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
 const nav=$('musicNav');$('query').addEventListener('focus',searchSuggestions);
 const menu=iconBtn('hamburger','사이드바 열기',showSide);menu.id='musicSide';nav.append(menu);
 for(const [k,title] of Object.entries(musicPages)){
  const ico={home:'home',fresh:'stack',radio:'air',library:'books',search:'search'}[k];
  const b=btn('',()=>visitMusic(k),ico);b.id='dest-'+k;b.setAttribute('aria-label',title);
  b.append(node('span','',title));nav.append(b)
 }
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
 lib.style.removeProperty('--paper');lib.style.removeProperty('--paper-ink');
 if(on&&view==='library'&&!splitView())document.documentElement.style.backgroundColor=document.body.classList.contains('dark')?'#11121a':'#ffffff';
 if(!on){delete lib.dataset.surface;return}
 const key=musicDestination(),title=musicTitle();
 const simple=!inside&&(tab===0||tab===1||tab===2)&&$('searchbox').hidden;
 lib.dataset.surface=artistBrowse()?'artists':inside?.hub||(inside?.detail|| (simple?'songs':key==='home'||key==='search'?key:'other'));
 for(const k of Object.keys(musicPages)){
  const el=$('dest-'+k);el.classList.toggle('chosen',key===k);
  if(key===k)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')
 }
 const library=$('dest-library');library.lastChild.textContent=key==='library'?title:'보관함';
 $('musicHeading').textContent=key==='library'?title:musicPages[key];
 $('musicBack').hidden=!inside?.originTab&&(key==='home'||key==='search'&&!inside?.discovery);
 const quick=$('musicQuick');
 quick.hidden=!(simple||inside?.facet||inside?.detail||inside?.hub==='library'||key==='home');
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
 if(inside?.detail==='album')paperTint(lookup(inside.ref))
}
function paperTint(t){
 if(!t||prefs.moreContrast||(!isDemo(t)&&!t.cover))return;
 const img=new Image(),lib=$('library');
 img.onload=()=>{
  if(inside?.detail!=='album'||inside.ref!==t.id||!musicLayout()||prefs.moreContrast)return;
  try{
   const c=document.createElement('canvas');c.width=c.height=10;const ctx=c.getContext('2d'),stock=isDemo(t)&&!t.custom;
   const w=img.width/(stock?3:1),h=img.height/(stock?2:1);
   ctx.drawImage(img,stock?t.demo%3*w:0,stock&&t.demo>2?h:0,w,h,0,0,10,10);
   const p=ctx.getImageData(0,0,10,10).data,sum=[0,0,0];
   for(let i=0;i<p.length;i+=4)for(let j=0;j<3;j++)sum[j]+=p[i+j];
   const dark=document.body.classList.contains('dark');
   const rgb=sum.map(v=>Math.round(dark?12+v*.002:178+v*.003));
   const color='rgb('+rgb.join(',')+')';
   lib.style.setProperty('--paper',color);
   if(view==='library'&&!splitView())document.documentElement.style.backgroundColor=color
  }catch{}
 };
 img.src=isDemo(t)&&!t.custom?'albums.png':'small/'+t.id+'?v='+t.cover
}
function coverPic(t,large=false){
 const pic=node('i');art(pic,t);
 if(large&&t.cover&&(!isDemo(t)||t.custom))pic.style.backgroundImage='url("art/'+t.id+'?v='+t.cover+'")';
 return pic
}
function musicSection(root,title,kind,open){
 const section=node('section','musicSection '+kind),h=node('h2'),rail=node('div','musicRail homeRail');
 if(open){const b=btn(title,open);b.append(svg('right'));h.append(b)}else h.textContent=title;
 section.append(h,rail);root.append(section);return rail
}
function musicCard(rail,t,name,caption,open,menu,large=false,eyebrow=''){
 const b=btn('',open,null,'musicTile'),pic=coverPic(t,large);
 const copy=desc(name,caption);if(eyebrow)copy.prepend(node('span','eyebrow',eyebrow));
 b.append(pic,copy);b.holdMenu=menu;rail.append(b);return b
}
function musicAlbums(root,title,items,style="squares"){
 if(!items.length)return;
 const rail=musicSection(root,title,style,()=>goTab(1));
 for(const t of items)musicCard(rail,t,t.album,t.artist,()=>openDetail(t,'album'),()=>collectionMenu(t,'album'))
}
function musicSongs(root,title,items,more){
 if(!items.length)return;
 const rail=musicSection(root,title,'squares',more||(()=>openMusicList(title,items)));
 for(const t of items.slice(0,24))musicCard(rail,t,t.title,t.artist,()=>startTrack(t,items),()=>trackMenu(t))
}
function openMusicList(name,items){
 const parent=snapshotShelf(),originTab=musicDestination();tab=4;inside={name,ids:ids(items),parent,originTab};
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
 const stations=[['내 음악 스테이션',available],['즐겨찾기 스테이션',available.filter(t=>starred(t)||likes.has(t.id))],
  ['다시 듣기',chartItems('count').filter(t=>!t.missing)],['최근 추가된 음악',available.slice(-50).reverse()]];
 const rail=musicSection(root,'나의 스테이션','features');
 for(const [name,items] of stations){
  if(!items.length)continue;
  const t=items[stations.findIndex(a=>a[0]===name)%items.length],b=musicCard(rail,t,name,items.length+'곡',()=>play(items),()=>openMusicList(name,items),true,'임의 재생');
  b.classList.add('station');b.append(svg('air'))
 }
 const groups=new Map();
 for(const t of available){const key=genreLabel(t);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(t)}
 const grid=musicSection(root,'장르별 스테이션','genres');
 for(const [name,items] of groups)musicCard(grid,items[0],name,items.length+'곡',()=>play(items),()=>openMusicList(name,items));
 root.append(node('p','localNote','이 기기에 저장된 곡을 임의 순서로 재생합니다.'))
}
function musicLanding(root,top){
 const key=inside?.hub||'home';root.className='musicLanding';$('bar').hidden=true;
 const reverse=collection.slice().reverse(),albums=[],seen=new Set();
 for(const t of reverse){
  const k=albumKey(t);if(!seen.has(k)){seen.add(k);albums.push(t)}
  if(albums.length>=30)break
 }
 const playable=collection.filter(t=>!t.missing);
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
  const recent=smartGroups(playable,latestStats)[0][1],ranked=chartItems('count').filter(t=>!t.missing);
  const favorite=playable.filter(t=>likes.has(t.id)||starred(t));
  const rail=musicSection(root,'인기 추천곡','features'),used=new Set();
  for(const [tag,items] of [['즐겨찾는 음악',favorite],['다시 듣기',recent],['자주 듣는 곡',ranked],['최근 추가',reverse],['내 보관함',playable]]){
   for(const t of items){
    if(t.missing||used.has(t.id))continue;
    used.add(t.id);musicCard(rail,t,t.title,t.artist,()=>startTrack(t,playable),()=>trackMenu(t),true,tag);
    if(tag!=='내 보관함'||used.size>=12)break
   }
  }
  musicSongs(root,'최근 재생한 음악',recent);
  if(detailLayout())mixRail(root,playable);
  musicAlbums(root,'최근 추가된 앨범',albums);
  musicSongs(root,'즐겨찾는 노래',favorite);
  musicSongs(root,'자주 듣는 음악',ranked,()=>chartPanel());
  musicPins(root);chartStrip(root)
 }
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
 tile('아티스트',artAt(2),()=>openFacet('artist','아티스트'));tile('앨범',artAt(0),()=>goTab(1));
 tile('플레이리스트',artAt(4),()=>goTab(3));tile('즐겨찾기',artAt(5),()=>goTab(2));
 for(const [k,name] of [['recent','최근 추가'],['linked','가사 있음'],['absent','가사 없음'],['folder','폴더'],['genre','장르']])tile(name,artAt(i),()=>openFacet(k,name));
 const genres=groupLibrary(items.filter(t=>t.genre),genreLabel);
 for(const g of genres.slice(0,60))tile(g.label,g.first,()=>openBrowsePage('genre',g.label,g.label));
 const tags=new Map();
 for(const t of items)for(const label of labels[t.id]?.tags||[]){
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
 const light=musicLayout()&&!splitView()&&view==='library'&&!document.body.classList.contains('dark');
 const paper=detailLayout()&&view==='library'&&inside?.detail==='album'&&$('library').style.getPropertyValue('--paper');
 document.documentElement.style.backgroundColor=paper||(light?'#ffffff':'#11121a');
 send('screen',{value:!!prefs.screen&&(splitView()||view==='player'),light})
}

