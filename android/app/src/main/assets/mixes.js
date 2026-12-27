'use strict';
const mixNames={picks:'나만을 위한 추천',replay:'나의 리플레이',favorites:'즐겨찾는 노래',rotation:'헤비 로테이션',discover:'새로운 발견',rewind:'다시 만난 음악',sing:'가사와 함께'};
const mixInfo={favorites:'별표를 누른 노래',rotation:'자주 재생한 노래',discover:'아직 듣지 않은 노래',rewind:'오랜만에 듣는 노래',sing:'가사가 있는 노래'};
const isMixPage=()=>!!inside?.curated&&Object.prototype.hasOwnProperty.call(mixInfo,inside.curated);
let replayRows=null;
function refreshCurated(kind){
 if(kind==='replay')send('replayLog');
 else send('statistics')
}
function openCurated(kind,period=''){
 if(!Object.prototype.hasOwnProperty.call(mixNames,kind))return;
 closeSide();closeSheet();clearTimeout(searchTimer);
 const parent=snapshotShelf(),originTab=musicDestination();
 if(kind==='replay')replayRows=null;
 tab=5;inside={curated:kind,name:mixNames[kind],parent,period,originTab};
 awayScroll=pendingShelf=null;
 $('searchbox').hidden=true;$('query').value='';renderLibrary();
 refreshCurated(kind)
}
function receiveReplay(data){
 if(!Array.isArray(data))return;
 replayRows=data.slice(0,3000);
 if(inside?.curated==='replay'||inside?.feed==='replay')requestShelfUpdate()
}
function favoriteSongs(items){
 const result=[],seen=new Set();
 for(const t of items){
  const ref=recordingId(t.id);
  if(seen.has(ref)||!visibleEntry(t))continue;
  const liked=lookup(likedRegistration(t.id));if(!liked)continue;
  seen.add(ref);result.push(favoriteVersion(t))
 }
 return result
}
function makeMixes(items,stats){
 const count=t=>Number(stats['count.'+t.id])||0,last=t=>Number(stats['last.'+t.id])||0;
 const available=items.filter(t=>!t.missing&&!t.temporary&&inShelf(t));
 const favorites=favoriteSongs(items);
 const artists=new Set(),genres=new Set();
 for(const t of available)if(likedRecording(t.id)||starred(t)||count(t)>1){
  if(t.artist)artists.add(artistKey(t));
  if(t.genre)genres.add(normalizeTerm(t.genre))
 }
 const played=available.filter(t=>count(t)>0);
 const fresh=[[],[],[]];
 for(let i=available.length-1;i>=0;i--){
  const t=available[i];
  if(!count(t))fresh[artists.has(artistKey(t))?0:t.genre&&genres.has(normalizeTerm(t.genre))?1:2].push(t)
 }
 const rotation=played.slice().sort((a,b)=>count(b)-count(a)||last(b)-last(a)).slice(0,25);
 const rewind=played.filter(t=>last(t)>0).sort((a,b)=>last(a)-last(b)).slice(0,25);
 const discover=fresh.flat().slice(0,25);
 const sing=[];
 for(const t of available){
  const selected=lyricVersion(t);if(selected)sing.push(selected);
  if(sing.length===25)break
 }
 sing.sort((a,b)=>Number(likedRecording(b.id))-Number(likedRecording(a.id))||last(b)-last(a));
 return {favorites,rotation,discover,rewind,sing}
}
function mixCover(kind,items,label){
 const cover=node('span','madeArt '+kind);
 cover.setAttribute('aria-hidden','true');
 if(kind==='favorites'){cover.append(svg('star'));return cover}
 const pile=node('span','coverStack');
 for(const t of items.slice(0,3).reverse())pile.append(coverPic(t));
 if(!items.length)pile.append(svg(kind==='replay'?'cycleChoices':'note'));
 cover.append(pile,node('b','',label||mixNames[kind]));return cover
}
function mixRail(root,items,full=false){
 const data=makeMixes(items,latestStats);
 const rail=musicSection(root,full?'나의 믹스':mixNames.picks,'madeRail',full?null:()=>openCurated('picks'));
 for(const kind of ['replay','rotation','discover','rewind','sing','favorites']){
  const songs=kind==='replay'?data.rotation:data[kind];
  if(!songs.length&&kind!=='replay'&&kind!=='favorites')continue;
  const b=btn('',()=>openCurated(kind),null,'mixCard');b.dataset.kind=kind;
  b.append(mixCover(kind,songs,kind==='replay'?'Replay':''),desc(mixNames[kind],kind==='replay'?'연도별 · 월별 감상 기록':songs.length+'곡 · '+mixInfo[kind]));
  rail.append(b)
 }
 return data
}
function sharePlaylist(title,items){
 const lines=[title+' · '+items.length+'곡'];
 let size=lines[0].length;
 for(const t of items){
  const line=[t.title,t.artist].filter(Boolean).join(' — ');
  if(size+line.length+1>986){lines.push('…');break}
  lines.push(line);size+=line.length+1
 }
 const text=lines.join('\n').slice(0,1000),box=sheet('플레이리스트 정보 공유','shareSummary');
 box.append(node('p','mixShare',text),node('p','','미리 보기에 표시된 텍스트만 공유합니다. 긴 목록은 일부만 표시됩니다.'));
 action(box,'공유 앱 선택','share',()=>{closeSheet();send('shareText',{text})})
}
function mixOptions(name,items){
 const box=sheet(name,'musicMenu');
 if(!items.length){box.append(node('p','','표시할 곡이 없습니다.'));return}
 action(box,'일반 목록으로 저장','save',()=>createList(null,ids(items)));
 action(box,'플레이리스트에 추가…','add',()=>collectionList(items));
 for(const [label,how,ico] of [['다음에 재생','next','next'],['대기열에 추가','end','playlist']])
  action(box,label,ico,()=>{closeSheet();enqueueMatches(items,how)});
 action(box,'플레이리스트 정보 공유','share',()=>sharePlaylist(name,items))
}
function curatedMenu(){
 if(inside.curated==='picks'){
  const box=sheet(mixNames.picks,'musicMenu');
  action(box,'나의 리플레이','cycleChoices',()=>openCurated('replay'));
  action(box,'날짜별 감상 기록','clock',dayPanel);
  action(box,'즐겨찾는 노래','star',()=>openCurated('favorites'));return
 }
 mixOptions(inside.curated==='replay'?periodLabel(inside.period)+' 리플레이':inside.name,displayed)
}
function showMix(root,kind,items,q,expanded){
 root.className='mixDetail selectedMix';
 const songs=q?items.filter(t=>trackMatches(t,q)):items;
 displayed=songs;
 const hero=node('section','mixHero'),art=node('div','mixArt'),info=node('div','mixInfo');
 art.append(mixCover(kind,items));hero.append(art,info);root.append(hero);
 const playable=songs.filter(t=>!t.missing),duration=playable.reduce((sum,t)=>sum+(t.duration||0),0);
 info.append(node('h2','',mixNames[kind]),node('span','',mixInfo[kind]),node('small','',songs.length+'곡'+(duration?' · '+durationLabel(duration):'')));
 const actions=group(info);
 const play=btn('재생',()=>startTrack(playable[0],playable),'play');
 const shuffle=iconBtn('shuffle','임의 재생',()=>startTrack(playable[Math.floor(Math.random()*playable.length)],playable,true));
 play.disabled=shuffle.disabled=!playable.length;
 actions.append(shuffle,play,iconBtn('dots','목록 동작',curatedMenu));
 if(!songs.length){
  root.append(node('p','empty',q?'검색 결과가 없습니다.':kind==='favorites'?'노래의 별표를 누르면 여기에 모입니다.':'조건에 맞는 곡이 없습니다.'));return
 }
 let shown=0;
 function append(){
  const end=Math.min(songs.length,Math.max(expanded,shown+80));
  for(;shown<end;shown++){
   const t=songs[shown],line=row(t,songs);
   if(!t.missing)line.querySelector('small').textContent=t.artist;
   root.append(line)
  }
  root.dataset.limit=String(end);
  if(shown<songs.length)appendPageControl(root,'더 보기',append)
 }
 append()
}
// Only the dated log has enough information for month and year totals.
function replayData(rows,items,period){
 const index=new Map(items.filter(t=>inShelf(t)&&!t.missing&&!t.temporary).map(t=>[t.id,t]));
 const records=[],months=new Set(),years=new Set();
 for(const row of rows){
  if(typeof row!=='string'||!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01]) ([01]\d|2[0-3]):[0-5]\d /.test(row))continue;
  const t=historyTrack(row.slice(17),index);if(!t)continue;
  records.push({t,date:row.slice(0,10)});years.add(row.slice(0,4));months.add(row.slice(0,7))
 }
 const periods=['all'];
 for(const year of [...years].sort().reverse())periods.push(year,...[...months].filter(m=>m.startsWith(year)).sort().reverse());
 // A saved period may temporarily have no visible tracks. Never borrow another period.
 if(!periods.includes(period)){
  if(/^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/.test(period))periods.push(period);
  else period=periods[1]||'all'
 }
 const days=new Set(),songs=new Map(),artists=new Map(),albums=new Map();let plays=0;
 function inc(map,key,t){if(!map.has(key))map.set(key,{t,n:0});map.get(key).n++}
 for(const {t,date} of records){
  if(period!=='all'&&!date.startsWith(period))continue;
  plays++;days.add(date);inc(songs,recordingId(t.id),t);
  const live=index.get(recordingId(t.id));
  if(live.artist)inc(artists,artistKey(live),live);
  if(live.album)inc(albums,albumKey(live),live)
 }
 const rank=m=>[...m.values()].sort((a,b)=>b.n-a.n);
 return {period,periods,plays,days:days.size,songs:rank(songs),artists:rank(artists),albums:rank(albums)}
}
function periodLabel(value){
 if(!value||value==='all')return '전체 기간';
 return value.slice(0,4)+'년'+(value.length>4?' '+Number(value.slice(5))+'월':'')
}
function replayPage(root){
 root.className='musicLanding replayPage';
 displayed=[];
 if(!replayRows){root.append(node('p','empty','감상 기록을 읽는 중…'));return}
 const report=replayData(replayRows,collection,inside.period);
 inside.period=report.period;
 const top=node('div','mixTop'),period=node('select');period.setAttribute('aria-label','감상 기간');
 for(const key of report.periods)period.add(new Option(periodLabel(key),key));
 period.value=report.period;period.onchange=()=>{inside.period=period.value;renderLibrary()};
 top.append(node('h1','',mixNames.replay),node('b','periodTitle','감상 기간'),period);root.append(top);
 if(!report.plays){
  root.append(node('p','empty',report.period==='all'?'이 보관함에서 음악을 재생하면 연도별·월별 감상 기록이 여기에 표시됩니다.':periodLabel(report.period)+'에 표시할 감상 기록이 없습니다.'),btn('보관함 열기',()=>musicGo('library'),'books'));return
 }
 const tracks=report.songs.map(x=>x.t);displayed=tracks;
 const banner=node('section','replayHero'),copy=node('div','replayCopy'),metrics=node('div','replayMetrics');
 for(const [n,text] of [[report.plays,'재생 횟수'],[tracks.length,'노래'],[report.artists.length,'아티스트'],[report.days,'감상한 날']]){
  const metric=node('span');metric.append(node('strong','',n.toLocaleString('ko-KR')),node('small','',text));metrics.append(metric)
 }
 const actions=node('div','replayButtons');
 actions.append(btn('재생',()=>startTrack(tracks[0],tracks),'play'),btn('목록으로 저장',()=>createList(null,ids(tracks)),'add'));
 copy.append(node('small','','SYNCNOTE  /  REPLAY'),node('b','',periodLabel(report.period)),metrics,actions);
 banner.append(copy,mixCover('replay',tracks,'Replay'));root.append(banner);
 root.append(node('p','mixHint','기기의 최근 3,000건 중 현재 보관함에서 재생할 수 있는 곡만 집계합니다.'));
 const ranking=musicSection(root,'가장 많이 들은 노래','songMatrix ranking',()=>openMusicList('리플레이 · '+periodLabel(report.period),tracks));
 for(const [i,{t,n}] of report.songs.slice(0,24).entries()){
  const line=node('div','smallSong'),b=btn('',()=>startTrack(t,tracks),null,'smallTrack');
  b.append(coverPic(t),node('b','rank',i+1),desc(t.title,t.artist+' · '+n+'회'));
  line.append(b,iconBtn('dots',t.title+' 더 보기',()=>trackMenu(t)));ranking.append(line)
 }
 for(const [key,label,entries] of [['artist','아티스트',report.artists],['album','앨범',report.albums]]){
  if(!entries.length)continue;
  const rail=musicSection(root,label,key==='artist'?'squares circleMix':'squares');
  for(const {t,n} of entries.slice(0,24))musicCard(rail,t,t[key],n+'회',()=>openDetail(t,key),()=>collectionMenu(t,key))
 }
 action(root,'날짜별 감상 기록','clock',dayPanel)
}
function drawCurated(root,top,expanded,q){
 $('bar').hidden=true;
 const kind=inside.curated;
 if(kind==='picks'){
  root.className='musicLanding picksPage';displayed=[];
  root.append(node('h1','',mixNames.picks));
  const data=mixRail(root,collection,true);
  musicSongs(root,'다시 듣기',data.rewind);
  musicSongs(root,'새롭게 발견한 노래',data.discover);
  if(!collection.length)action(root,'음악 추가','add',addMenu)
 }else if(kind==='replay')replayPage(root);
 else showMix(root,kind,makeMixes(collection,latestStats)[kind],q,expanded);
 root.scrollTop=top
}
