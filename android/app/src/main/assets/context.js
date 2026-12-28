'use strict';
// Keep category labels independent of the saved tab IDs and navigation stack.
function shelfContext(){
 const kind=inside?.detail==='artist'?'아티스트':inside?.detail==='album'?'앨범':
  inside?.facet?shelvesFor([]).find(a=>a[0]===inside.facet)?.[1]:
  inside?.rule?'스마트 목록':inside?.advanced?'상세 검색':inside?.ids?'목록':null;
 const label=kind||navLabels[tab];
 const scope=inside?.name&&inside.name!==label?label+' · '+inside.name:label;
 [...$('tabs').children].forEach((button,i)=>{
  const title=i===tab&&kind?kind:navLabels[i];
  if(button.textContent!==title)button.textContent=title;
  button.setAttribute('aria-label',i===tab&&inside?scope+' · '+navLabels[i]+' 처음으로':title);
 });
 $('scope').textContent=scope;
 $('scope').title=scope;
 $('query').setAttribute('aria-label',scope+'에서 검색');
 $('query').placeholder=inside?.facet&&facetField[inside.facet]&&inside.key===undefined?
  label+' 이름 검색':inside?.ids?'이 목록에서 검색':'곡, 아티스트, 앨범, 태그'
}
function coverUnpin(rail,button,c){
 const tile=node('div','pinTile');
 const remove=iconBtn('close',c.name+' 고정 해제',()=>{
  const x=rail.scrollLeft;
  if(c.list)patchList(c.list,{pinned:false});
  else togglePin(c.t,c.key.split(':')[0]);
  const next=$('shelf').querySelector('.pins .homeRail');
  if(next)next.scrollLeft=x;
 });
 remove.className='unpin';tile.append(button,remove);rail.append(tile)
}
function fileDetails(t){
 const box=sheet('음원 파일 정보','fileDetails');
 box.append(songBadge(t));
 const data=node('dl','fileFacts');
 const values=[['파일명',t.file||(isDemo(t)?'내장 데모':'정보 없음')],
  ['저장 위치',folderLabel(t)],['형식',formatOf(t).toUpperCase()||(isDemo(t)?'WAV':'정보 없음')],
  ['크기',t.fileBytes>0?(t.fileBytes/1000000).toLocaleString('ko-KR',{maximumFractionDigits:2})+' MB':'정보 없음'],
  ['재생 시간',t.duration>0?short(t.duration):'정보 없음'],['아티스트',credited(t)],['앨범',t.album],
  ['장르',genreLabel(t)],['파일 상태',t.missing?'연결 필요':t.temporary?'임시 연결':'연결됨'],
  ['가사',pref('edit.'+t.id,null)?.raw?'편집본 있음':link(t)?'연결됨':'연결 안 됨']];
 for(const [label,value] of values)data.append(node('dt','',label),node('dd','',value||'정보 없음'));
 box.append(data);action(box,'곡 정보와 표지 편집','pen',()=>trackInfo(t));
 action(box,'곡 메뉴로 돌아가기','left',()=>trackMenu(t))
}
function artistCredits(ref,library,aliases){
 const canonical=normalizeTerm(ref.artist);
 const names=new Set([canonical,...aliases.map(normalizeTerm)]);
 const matches=name=>names.has(normalizeTerm(name));
 // Only explicit artist credits, never a partial match in a title.
 const credits=new Map();
 for(const t of library){
  if(!inShelf(t)||isDemo(t)!==isDemo(ref)||matches(t.artist)||matches(credited(t)))continue;
  const parts=credited(t).split(/\s*(?:[,;、&／/]|(?:\s+|\s*[(\[])(?:feat(?:uring)?\.?|ft\.?|with|x)\s+)\s*/i);
  if(parts.length<2||!parts.some(s=>matches(s.replace(/[)\]]+$/,''))))continue;
  if(!credits.has(albumKey(t)))credits.set(albumKey(t),t)
 }
 return [...credits.values()]
}
function artistInfo(t){
 const box=sheet('아티스트 정보','artistInfo'),all=detailTracks(t,'artist');
 const badge=songBadge(t);
 badge.querySelector('.desc').replaceChildren(node('b','',t.artist),node('small','',new Set(all.map(albumKey)).size+'개 앨범 · '+all.length+'곡'));
 box.append(badge);
 const aliases=libraryView.aliases.filter(([,name])=>normalizeTerm(name)===normalizeTerm(t.artist)).map(([a])=>a);
 const guests=artistCredits(t,tracks,aliases);
 box.append(node('h3','','별칭'),node('p','',aliases.join(' · ')||'등록된 별칭이 없습니다.'));
 if(!isDemo(t))action(box,'별칭 관리','pen',aliasPanel);
 box.append(node('h3','','참여 앨범 · '+guests.length));
 if(!guests.length)box.append(node('p','','아티스트 표기에 공동 참여가 명시된 다른 앨범이 없습니다.'));
 pageActions(box,guests,track=>{
  const b=btn('',()=>openDetail(track,'album'),null,'action guestAlbum'),pic=node('i');art(pic,track);
  b.append(pic,desc(track.album,credited(track)),svg('right'));box.append(b)
 });
 box.append(node('h3','','자주 듣는 곡'));
 const ranked=node('div','rankedSongs');box.append(ranked);
 function refresh(){
  const count=x=>Number(latestStats['count.'+x.id]||0);
  const best=all.filter(x=>count(x)>0).sort((a,b)=>count(b)-count(a)).slice(0,10);
  ranked.replaceChildren();
  if(!best.length)ranked.append(node('p','','재생 기록이 쌓이면 여기에 표시됩니다.'));
  for(const track of best){
   const b=btn('',()=>startTrack(track,best),'play','action');
   b.append(desc(track.title,track.album),node('small','',count(track)+'회'));ranked.append(b)
  }
 }
 ranked.refresh=refresh;refresh();send('statistics')
}
function columnSwitch(box){
 const b=btn('',()=>{
  if(!saveSettings({readColumn:!prefs.readColumn}))return;previewUpdate?.(true);
  layoutPlayer();hold=0;paint(true);requestAnimationFrame(()=>paint(true));update()
 },null,'columnSwitch');
 function update(){
  b.replaceChildren(svg(prefs.readColumn?'check':'columns'),document.createTextNode('가사 한 열로 읽기'),node('small','',prefs.readColumn?'켬':'끔'));
  b.setAttribute('aria-pressed',!!prefs.readColumn)
 }
 update();box.append(b)
}
