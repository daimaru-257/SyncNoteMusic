'use strict';
function shareSummary(kind,t){
 const label={song:'노래',album:'앨범',artist:'아티스트'}[kind];
 if(!label||!t)return;
 const parts=kind==='artist'?[t.artist]:kind==='album'?[t.album,t.artist]:[t.title,t.artist,t.album];
 const text=parts.filter(Boolean).join(' · ').slice(0,1000);
 if(!text.trim())return toast('공유할 정보가 없습니다.');
 const box=sheet(label+' 정보 공유','shareSummary');
 box.append(node('p','sample',text),node('p','','위 텍스트만 공유합니다. 음원 파일과 경로, 가사 및 표지는 포함되지 않습니다.'));
 action(box,'공유 앱 선택','share',()=>{closeSheet();send('shareText',{text})})
}
function radioPool(t){
 const related=[],sameArtist=[],rest=[],genres=new Set(t.genre?[normalizeTerm(t.genre)]:[]);
 for(const item of collection){
  if(item.missing||sameRecording(item.id,t.id))continue;
  if(t.artist&&t.artist===item.artist)sameArtist.push(item);
  else if(item.genre&&genres.has(normalizeTerm(item.genre)))related.push(item);
  else rest.push(item)
 }
 const order=items=>items.slice().sort((x,y)=>(latestStats['last.'+x.id]||0)-(latestStats['last.'+y.id]||0));
 const result=t.missing?[]:[t];
 const first=order(sameArtist),second=order(related);
 for(let i=0;i<Math.max(first.length,second.length)&&result.length<30;i++){
  if(first[i])result.push(first[i]);
  if(second[i])result.push(second[i])
 }
 return result.concat(order(rest).slice(0,Math.max(0,12-result.length))).slice(0,30)
}
function songStation(t){
 const pool=uniqueSongs(radioPool(t),t.id);
 if(!pool.length)return toast('재생할 수 있는 곡이 없습니다.');
 const box=sheet('스테이션 생성','stationView');
 box.append(songBadge(t),node('p','','같은 아티스트와 장르를 우선하고 나머지는 보관함에서 오래 듣지 않은 곡으로 채웁니다.'));
 group(box).append(btn('재생',()=>startTrack(pool[0],pool),'play','accent'),btn('목록에 저장',()=>collectionList(pool),'add'));
 for(const item of pool)box.append(row(item,pool))
}
function songTools33(box,t){
 action(box,'노래 정보 공유','share',()=>shareSummary('song',t));
 action(box,'스테이션 생성','air',()=>songStation(t))
}
function stationGroups(available){
 const favorites=available.filter(t=>starred(t)||likedRecording(t.id)).map(favoriteVersion),groups=smartGroups(available,latestStats);
 const stations=[['내 음악',available],['즐겨찾기',favorites],['다시 듣기',groups[0][1]],['자주 듣는 곡',groups[1][1]],['최근 추가',groups[5][1]],['새로운 발견',groups[3][1]],['가사와 함께',lyricSongs(available)],['오래 들은 곡',groups[2][1]]].filter(([,items])=>items.length);
 return {stations,groups}
}
function localStations(root,available){
 const {stations,groups}=stationGroups(available);
 const tones=['#ed2534','#1770e6','#db7a15','#e83c97','#353641','#5995c7','#6b52e6','#1c8474'];
 const strip=musicSection(root,'스테이션','stationStrip');
 const wall=musicSection(root,'나의 스테이션','stationWall');
 stations.forEach(([name,items],i)=>{
  const run=()=>startTrack(items[Math.floor(Math.random()*items.length)],items,true);
  const show=()=>openMusicList(name,items,'station');
  const mark=()=>{
   const b=node('span','stationMark');
   const title=node('b','',name);
   b.append(svg('air'),title,node('small','','SyncNote 라디오'));return b
  };
  const tile=btn('',run,null,'station stationLogo');
  tile.holdMenu=show;tile.style.setProperty('--radio-tint',tones[i]);
  tile.setAttribute('aria-label',name+' 임의 재생');tile.append(mark());strip.append(tile);
  const box=node('div','stationPanel');box.style.setProperty('--radio-tint',tones[i]);
  const logo=btn('',run);logo.setAttribute('aria-label',name+' 임의 재생');logo.append(mark());logo.holdMenu=show;
  const info=btn('',show,null,'stationInfo');info.append(desc(name+' 스테이션',items.length+'곡 · 보관함에서 듣기'),svg('right'));
  box.append(logo,info);wall.append(box)
 });
 const categories=new Map();
 for(const t of available){const key=genreLabel(t);if(!categories.has(key))categories.set(key,[]);categories.get(key).push(t)}
 if(categories.size>1){
  const grid=musicSection(root,'장르별 스테이션','genres');
  for(const [name,items] of categories)musicCard(grid,items[0],name,items.length+'곡',()=>startTrack(items[Math.floor(Math.random()*items.length)],items,true),()=>openMusicList(name,items,'stationGenre'))
 }
 const artists=groupLibrary(available.filter(t=>t.artist),t=>t.artist);
 if(artists.length){
  const hosts=musicSection(root,'아티스트 스테이션','squares artistStation',()=>openFacet('artist','아티스트'));
  for(const g of artists.slice(0,24)){
   const preview=()=>songStation(g.first);
   musicCard(hosts,g.first,g.label,'스테이션 보기',preview,()=>collectionMenu(g.first,'artist'))
  }
 }
 compactSongs(root,'다시 듣기',groups[0][1],'station');
 root.append(node('p','localNote','기기에 있는 곡을 임의 순서로 재생합니다. 카드 아래의 제목을 누르면 수록곡이 열립니다.'))
}
function compactSongs(root,title,items,metric){
 if(!items.length)return;
 const rail=musicSection(root,title,'songMatrix',()=>openMusicList(title,items,metric));
 for(const t of items.slice(0,18)){
  const line=node('div','smallSong'),open=btn('',()=>startTrack(t,items),null,'smallTrack');
  open.append(coverPic(t),desc(t.title,t.artist));open.holdMenu=()=>trackMenu(t);
  line.append(open,iconBtn('dots',t.title+' 더 보기',()=>trackMenu(t)));rail.append(line)
 }
}
function releaseStories(root,albums,reverse){
 const rail=musicSection(root,'최근 추가된 앨범','banners stories');
 for(const t of albums.slice(0,12))storyTile(rail,t,t.genre||'최근 추가된 앨범');
 const artists=[],seen=new Set();
 for(const t of reverse)if(t.artist&&!seen.has(t.artist)){
  artists.push(t);seen.add(t.artist);if(artists.length===18)break
 }
 if(artists.length){
  const shelf=musicSection(root,'최근 추가한 아티스트','squares circleMix',()=>openFacet('artist','아티스트'));
  artists.forEach(t=>musicCard(shelf,t,t.artist,'',()=>openDetail(t,'artist'),()=>collectionMenu(t,'artist')))
 }
 compactSongs(root,'새로 추가한 노래',reverse.slice(0,50),'newest');
 musicSongs(root,'아직 듣지 않은 곡',reverse.filter(t=>!latestStats['count.'+t.id]));
 chartStrip(root)
}

function openBrowsePage(kind,name,term=''){
 const parent=snapshotShelf();
 closeSheet();tab=5;inside={discovery:kind,name,term,parent};
 $('searchbox').hidden=true;$('query').value='';
 renderLibrary();send('statistics')
}
function browseSongs(source){
 const available=collection.filter(t=>!t.missing);
 if(source.discovery==='chart')return available;
 return available.filter(t=>source.discovery==='genre'?genreLabel(t)===source.term:
  (recordingLabels(t.id)?.tags||[]).some(tag=>normalizeTerm(tag)===normalizeTerm(source.term)))
}
function sortedRanking(items,key){
 if(key==='all')return items;
 return items.filter(t=>Number(latestStats[key+'.'+t.id])>0).sort((a,b)=>
  (latestStats[key+'.'+b.id]-latestStats[key+'.'+a.id])||collator.compare(a.title,b.title))
}
function localRanking(root,items,label,key){
 const tracks=sortedRanking(items,key);
 if(!tracks.length)return;
 const rail=musicSection(root,label,'songMatrix ranking',()=>openMusicList(label,tracks,key));
 for(const [i,t] of tracks.slice(0,24).entries()){
  const line=node('div','smallSong'),button=btn('',()=>startTrack(t,tracks),null,'smallTrack');
  button.holdMenu=()=>trackMenu(t);
  button.append(coverPic(t),node('b','rank',String(i+1)),desc(t.title,t.artist));
  line.append(button,iconBtn('dots',t.title+' 더 보기',()=>trackMenu(t)));rail.append(line)
 }
}
function browsePage(root,top){
 root.className='musicLanding browsePage';$('bar').hidden=true;
 const {discovery,name,term}=inside;
 root.append(node('h1','browseTitle',name));
 const available=browseSongs(inside);
 if(discovery==='chart'){
  localRanking(root,available,'인기곡','count');
  localRanking(root,available,'많이 들은 곡','ms');
  const rank=new Map();
  for(const t of available){
   const plays=latestStats['count.'+t.id]||0;
   if(!plays||!t.artist)continue;
   const item=rank.get(t.artist)||{t,n:0};
   item.n+=Number(plays);rank.set(t.artist,item)
  }
  if(rank.size){
   const artists=musicSection(root,'자주 들은 아티스트','squares circleMix');
   for(const {t,n} of [...rank.values()].sort((a,b)=>b.n-a.n).slice(0,24)){
    musicCard(artists,t,t.artist,n+'회',()=>openDetail(t,'artist'),()=>collectionMenu(t,'artist'))
   }
  }
  if(!root.querySelector('.ranking'))root.append(node('p','empty','이 기기에서 음악을 들으면 재생 횟수와 시간에 따라 차트가 만들어집니다.'));
  action(root,'날짜별 감상 기록','clock',dayPanel)
 }else{
  const songs=available;
  if(!songs.length)root.append(node('p','empty','이 분류에 재생할 곡이 없습니다.'));
  const albums=[...new Map(songs.map(t=>[albumKey(t),t])).values()].reverse();
  if(albums.length){
   const wall=musicSection(root,'추천 앨범','banners stories');
   for(const t of albums.slice(0,12))storyTile(wall,t,name);
   compactSongs(root,'노래',songs);
   localRanking(root,songs,'자주 들은 곡','count');
   const byArtist=new Map(songs.filter(t=>t.artist).map(t=>[t.artist,t]));
   const artists=musicSection(root,'아티스트','squares circleMix');
   for(const t of [...byArtist.values()].slice(0,24))musicCard(artists,t,t.artist,'',()=>openDetail(t,'artist'),()=>collectionMenu(t,'artist'));
   action(root,'이 분류의 모든 곡 보기','list',()=>openMusicList(name,songs))
  }
 }
 root.scrollTop=top
}
function storyTile(rail,t,caption){
 const tile=btn('',()=>openDetail(t,'album'),null,'story');
 const text=desc(t.album||'앨범 정보 없음',t.artist);
 text.prepend(node('span','eyebrow',caption));
 const poster=node('span','storyCover');poster.append(coverPic(t,true),node('span','storyText',t.title||t.album),coverPic(t));
 tile.append(text,poster);tile.holdMenu=()=>collectionMenu(t,'album');rail.append(tile)
}
function searchSuggestions(){
 if(!detailLayout()||tab!==0||inside||$('searchbox').hidden||$('query').value)return;
 const root=$('shelf'),recent=pref('recentQueries',[]);
 root.querySelector('.searchHistory')?.remove();
 if(!Array.isArray(recent)||!recent.length)return;
 const wrap=node('section','searchHistory'),head=node('h2','','최근 검색어');
 head.append(btn('편집',previousSearches));
 const strip=node('div','historyTerms');
 for(const term of recent.slice(0,12)){
  if(typeof term!=='string')continue;
  strip.append(btn(term,()=>{
   $('query').value=term;rememberTerm(term);resultKind='all';renderLibrary()
  },'clock'))
 }
 wrap.append(head,strip);root.prepend(wrap);root.scrollTop=0
}
