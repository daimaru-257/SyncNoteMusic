'use strict';
// Full navigation stacks stay in memory. Personal.js persists the active screen only.
let wideLibrary=false,awayScroll=null,genreJob=null,genreToken=0;
const librarySlots=new Map();
// Restoring system bars can shrink the viewport after the first scrollTop write.
// Retain the original offset only until it fits or the user interacts again.
let pendingShelf=null;
function settleShelf(){
 const p=pendingShelf,s=$('shelf');
 if(!p||$('library').hidden)return;
 if(performance.now()>p.until||inside!==p.inside||tab!==p.tab){pendingShelf=null;return}
 s.scrollTop=p.top;
 if(Math.abs(s.scrollTop-p.top)<1)pendingShelf=null;
 s.onscroll?.();
}
function resumeShelf(top){
 pendingShelf={top,tab,inside,until:performance.now()+1050};
 settleShelf();
 if(pendingShelf)requestAnimationFrame(settleShelf);
}
function albumPlace(root){
 const rail=root.querySelector('.albumRail');
 return Number(rail?.dataset.visible)||rail?.scrollLeft||0
}
function snapshotShelf(){
 const shelf=$('shelf');
 return {tab,inside,resultKind,songFilter,rails:tab===5?[...shelf.querySelectorAll('.homeRail,.musicRail')].map(r=>r.scrollLeft):null,query:$('query').value,search:!$('searchbox').hidden,
  top:awayScroll??shelf.scrollTop,limit:Number(shelf.dataset.limit)||0,
  side:albumPlace(shelf)};
}
function restoreShelf(saved){
 if(!saved)return;
 clearTimeout(searchTimer);
 tab=saved.tab;inside=saved.inside;
 songFilter=Object.keys(songFilters).includes(saved.songFilter)?saved.songFilter:'all';
 resultKind=Object.keys(resultKinds).includes(saved.resultKind)?saved.resultKind:'all';
 $('searchbox').hidden=!saved.search;$('query').value=saved.query;
 renderLibrary(false,saved);
 if(saved.rails&&tab===5)$('shelf').querySelectorAll('.homeRail,.musicRail').forEach((r,i)=>r.scrollLeft=saved.rails[i]||0);
 if((tab===4||tab===5)&&(!inside||inside.hub))send('statistics');
}
function visitTab(next){
 if(tab===next){goTab(next);return}
 librarySlots.set(tab,snapshotShelf());
 const saved=librarySlots.get(next);
 if(saved&&(!saved.inside?.detail||lookup(saved.inside.ref))&&
   !(saved.inside&&next===3&&!saved.inside.rule&&!lists.includes(saved.inside)))restoreShelf(saved);
 else goTab(next);
 revealPane($('shelf'));
}
function libraryLayout(split){
 const wide=matchMedia('(min-width:960px) and (min-height:630px)').matches;
 const b=$('libraryWidth');
 b.hidden=!wide;
 icon(b,split?'expand':'columns',split?'보관함 넓게 보기':'분할 화면으로');
 document.body.classList.toggle('browsingWide',wide&&!split);
}
function miniShow(next){
 if(!song)return;
 if(next==='queue')queueReturn=mode==='lyric'?'lyric':'cover';
 changeMode(next);
 setListening(true);
}
function miniState(){
 $('miniMix').classList.toggle('on',shuffled);$('miniMix').setAttribute('aria-pressed',String(shuffled));
 $('miniRepeat').classList.toggle('on',!!repeat);
 icon($('miniRepeat'),repeat===2?'one':'repeat',['반복 끔','전체 반복','한 곡 반복'][repeat]);
}
function bindLibrary(){
 for(const input of ['pointerdown','wheel','keydown'])$('library').addEventListener(input,()=>pendingShelf=null,{passive:true,capture:true});
 if(window.ResizeObserver)new ResizeObserver(settleShelf).observe($('shelf'));
 click('libraryWidth',()=>{
  const pos=snapshotShelf();
  if(splitView())wideLibrary=true;
  else {wideLibrary=false;if(prefs.split===false){prefs.split=true;store('prefs',prefs)}}
  view='library';panes();renderLibrary(false,pos);requestAnimationFrame(()=>paint(true));
 });
 for(const [name,other] of [['miniPrev','prev'],['miniMix','shuffle'],['miniRepeat','repeat'],['miniMore','more']])
  click(name,()=>$(other).click());
 click('miniEdit',openEditor);
 click('miniLoop',()=>doc.rows.length&&loopA<0?lineLoop():bookmarks());
 click('miniLyrics',()=>miniShow('lyric'));click('miniQueue',()=>miniShow('queue'));
}
function genreLabel(t){
 const tag=(t.genre||'').trim();
 return tag|| (isDemo(t)?'데모 음악':'장르 미지정');
}
function folderLabel(t){return t.folder||(isDemo(t)?'데모 음악':'개별 파일')}
function groupLibrary(items,by){
 const map=new Map();
 for(const t of items){
  const label=by(t);
  let g=map.get(label);
  if(!g){g={label,first:t,count:0};map.set(label,g)}
  g.count++;
 }
 return [...map.values()].sort((a,b)=>collator.compare(a.label,b.label));
}
function shelvesFor(items){
 return [
  ['genre','장르','note',items.some(t=>!isDemo(t)&&!t.missing&&t.genre==null)?'태그 확인':new Set(items.map(genreLabel)).size+'개 분류'],
  ['folder','폴더','folder',new Set(items.map(folderLabel)).size+'개 위치'],
  ['artist','아티스트','wave',new Set(items.map(t=>t.artist)).size+'명'],
  ['linked','가사 있음','words',items.filter(link).length+'곡'],
  ['absent','가사 없음','pen',items.filter(t=>!link(t)).length+'곡'],
  ['recent','최근 추가','clock',Math.min(50,items.length)+'곡']
 ];
}
function shelfCards(root,items){
 const cards=node('div','shelfCards');
 const data=new Map(shelvesFor(items).map(r=>[r[0],r]));
 const bar=node('div','homeTools');bar.append(btn('분류 편집',categoryEditor,'pen'),iconBtn('settings','홈과 탭 편집',tabEditor));$('bar').append(bar);
 if(!visibleFacets().length){root.append(btn('탐색에 표시할 분류 선택',categoryEditor,'add'));return}
 for(const k of visibleFacets()){
  const [kind,title,ico,n]=data.get(k);
  const card=btn('',()=>openFacet(kind,title),ico,'shelfCard '+kind);
  card.dataset.kind=kind;card.append(node('b','',title),node('small','',n));
  cards.append(card);
 }
 root.append(cards);
}
function openFacet(kind,name,key){
 const parent=snapshotShelf();
 tab=4;inside={facet:kind,name,key,parent};
 $('query').value='';$('searchbox').hidden=true;
 renderLibrary();
 if(kind==='genre'&&key===undefined)loadGenres();
}
function loadGenres(){
 if(genreJob)return;
 const ids=collection.filter(t=>!isDemo(t)&&!t.missing&&t.genre==null).map(t=>t.id);
 if(!ids.length)return;
 genreJob={token:++genreToken,ids,index:0};nextGenres();
}
function nextGenres(){
 const job=genreJob,ids=job.ids.slice(job.index,job.index+32);
 job.index+=ids.length;
 const el=$('genreState');if(el)el.textContent='장르 확인 중 · '+job.index+' / '+job.ids.length;
 send('genres',{ids,token:job.token,finish:job.index===job.ids.length});
}
function acceptGenres(msg){
 if(!msg){genreJob=null;if($('genreState'))$('genreState').textContent='다시 열어 장르를 확인하세요.';return}
 if(!genreJob||msg.token!==genreJob.token)return;
 for(const [id,value] of Object.entries(msg.values)){
  const t=lookup(id);if(t){t.genre=value;indexTrack(t)}
 }
 if(genreJob.index<genreJob.ids.length)return nextGenres();
 genreJob=null;
 if(tab===4&&(!inside||inside.facet==='genre'))renderLibrary(true);
}
const facetField={genre:genreLabel,folder:folderLabel,artist:t=>t.artist||'아티스트 정보 없음'};
function facetItems(group,items){
 const field=facetField[group.facet];
 if(field)return items.filter(t=>field(t)===group.key);
 if(group.facet==='recent')return collection.slice(-50).reverse().filter(t=>trackMatches(t,normalizeTerm($('query').value)));
 return items.filter(t=>!!link(t)===(group.facet==='linked'));
}
function drawFacets(root,view,q,top,limit){
 if(view.facet==='artist')return artistsPage(root,view,q,top,limit);
 root.className='facetPage';
 const all=groupLibrary(collection,facetField[view.facet]).filter(g=>!q||normalizeTerm(g.label).includes(q));
 $('heading').textContent=view.name+' · '+all.length;
 $('query').placeholder=view.name+' 검색';
 for(const k of ['mix','all','multi','sort'])$(k).hidden=true;
 if(view.facet==='genre'){
  const caption=node('p','facetHint',genreJob?'장르 확인 중…':'파일의 장르 태그를 기준으로 표시합니다.');
  caption.id='genreState';root.append(caption);
 }
 if(!all.length)root.append(node('p','empty','표시할 항목이 없습니다.'));
 const grid=node('div','facetGrid');root.append(grid);let at=0;
 function more(){
  const end=Math.min(all.length,Math.max(at+60,limit));
  for(;at<end;at++){
   const {first,label,count}=all[at];
   const b=btn('',()=>view.facet==='artist'?openDetail(first,'artist'):openFacet(view.facet,label,label),null,'facetCard');
   if(view.facet==='artist')b.holdMenu=()=>collectionMenu(first,'artist');
   const pic=node('i');art(pic,first);b.append(pic,desc(label,count+'곡'));grid.append(b);
  }
  root.dataset.limit=String(at);
  if(at<all.length){const b=btn('더 보기',()=>{b.remove();more()},'down','action');root.append(b)}
 }
 more();root.scrollTop=top;
}
function albumLine(t,items,i){
 const el=row(t,items),play=el.querySelector('.track');
 el.classList.add('albumLine');
 play.firstElementChild.replaceWith(node('span','trackNo',String(i+1).padStart(2,'0')));
 const lyric=link(t);
 if(!t.missing&&!t.temporary)play.querySelector('small').textContent=(lyric?'가사 있음':'가사 없음')+(formatOf(t)?'  ·  '+formatOf(t).toUpperCase():'');
 play.querySelector('.runtime').setAttribute('aria-label','재생 시간');
 return el;
}
