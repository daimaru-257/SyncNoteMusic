'use strict';
function validExtras(p){
 const stars=p.starArtists;
 return validMusicLibrary(p)&&['editorLayout','moreContrast','stillCover','slowBackground'].every(k=>p[k]===undefined||typeof p[k]==='boolean')&&
  (p.appearance===undefined||['system','light','dark'].includes(p.appearance))&&
  (p.artistAlbumOrder===undefined||['title','added','date'].includes(p.artistAlbumOrder))&&
  (stars===undefined||uniqueArray(stars,s=>typeof s==='string'&&/^[dm]:./u.test(s)&&s.length<=1024))
}
const systemColors=matchMedia('(prefers-color-scheme: dark)');
let androidNight;
function paintAppearance(){
 const mode=prefs.appearance||(prefs.dark?'dark':'light');
 document.body.classList.toggle('dark',mode==='system'?(androidNight??systemColors.matches):mode==='dark');
 document.body.classList.toggle('contrast',!!prefs.moreContrast);
 document.body.classList.toggle('stillCover',!!prefs.stillCover)
}
systemColors.addListener(()=>{if(androidNight===undefined)paintAppearance()});
function saveAppearance(changes){
 if(!store('prefs',{...prefs,...changes}))return false;
 Object.assign(prefs,changes);applyPrefs();return true
}
function displayPanel(){
 const box=sheet('테마와 모션','appearance');
 box.append(node('h3','','보관함과 메뉴'));
 const modes=group(box);modes.id='colorMode';
 for(const [v,title] of [['system','시스템'],['light','라이트'],['dark','다크']]){
  const current=(prefs.appearance||(prefs.dark?'dark':'light'))===v;
  const b=btn(title,()=>{if(saveAppearance({appearance:v,dark:v==='dark'}))displayPanel()},null,current?'on':'');
  b.setAttribute('aria-pressed',current);modes.append(b)
 }
 for(const [k,title,sub] of [
  ['moreContrast','대비 증가','보조 문구와 구분선을 선명하게 하고 메뉴 배경을 불투명하게 합니다.'],
  ['stillCover','표지 움직임 끄기','표지를 확대하거나 화면 사이에서 이동하는 효과와 곡 변경 애니메이션을 줄입니다.'],
  ['slowBackground','배경 속도 낮추기','앨범 색 배경만 기본 속도의 35%로 움직입니다. 배경 끄기와 기기 절전 설정이 우선합니다.']
 ]){
  const b=action(box,title+' · '+(prefs[k]?'켬':'끔'),prefs[k]?'check':'settings',()=>{
   const top=box.scrollTop;if(saveAppearance({[k]:!prefs[k]})){displayPanel();box.scrollTop=top}
  });
  b.id=k;b.setAttribute('aria-pressed',!!prefs[k]);box.append(node('p','optionHelp',sub))
 }
 action(box,'컬러 테마와 가사 설정','words',themePanel)
}
const artistKey=t=>(isDemo(t)?'d:':'m:')+normalizeTerm(t.artist);
function artistStarKeys(t){
 const key=artistKey(t),members=!isDemo(t)&&aliasMembers.get(normalizeTerm(t.artist));
 return members?[key,...Array.from(members,name=>'m:'+normalizeTerm(name))]:[key]
}
function starred(t){return !!prefs.starArtists?.length&&artistStarKeys(t).some(k=>prefs.starArtists.includes(k))}
function toggleArtistStar(t,after){
  const keys=new Set(artistStarKeys(t)),on=starred(t);
  const next=(prefs.starArtists||[]).filter(x=>!keys.has(x));
  if(!on)next.push(isDemo(t)?artistKey(t):'m:'+normalizeTerm(credited(t)));
  if(!store('prefs',{...prefs,starArtists:next}))return;
  prefs.starArtists=next;renderLibrary(true);if(after)after()
}
function artistStar(t,after){
 const on=starred(t),name=t.artist+(on?' 즐겨찾기 해제':' 즐겨찾기 추가');
 const b=iconBtn('star',name,()=>toggleArtistStar(t,after));
 b.className='artistStar';b.setAttribute('aria-pressed',on);return b
}
const initials='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
function initialGroup(name){
 const c=name.trim().normalize('NFC').charAt(0).toUpperCase(),code=c.charCodeAt(0)-0xac00;
 if(code>=0&&code<11172)return initials[Math.floor(code/588)];
 return /^[A-Zㄱ-ㅎ]$/.test(c)?c:'#'
}
function artistMatches(label,q){
 if(!q||normalizeTerm(label).includes(q))return true;
 return /^[ㄱ-ㅎ]+$/.test(q)&&Array.from(label.replace(/\s/g,''),initialGroup).join('').includes(q)
}
function artistsPage(root,view,q,top,limit){
 root.className='facetPage artistBrowser';
 for(const k of ['mix','all','multi','sort'])$(k).hidden=true;
 $('query').placeholder='이름 또는 초성';
 const all=groupLibrary(collection,facetField.artist).filter(g=>artistMatches(g.label,q)&&(!view.favorites||starred(g.first)));
 const sections=new Map();
 for(const g of all){
  const key=initialGroup(g.label);
  if(!sections.has(key))sections.set(key,[]);
  sections.get(key).push(g)
 }
 $('heading').textContent='아티스트 · '+all.length;
 const tools=node('div','homeTools'),filter=btn(view.favorites?'즐겨찾기만':'즐겨찾기',()=>{
  view.favorites=!view.favorites;view.letter='';renderLibrary()
 },'star',view.favorites?'on':'');
 filter.id='artistOnly';filter.setAttribute('aria-pressed',!!view.favorites);tools.append(filter);$('bar').append(tools);
 if(!all.length){root.append(node('p','empty',view.favorites?'표시할 즐겨찾기가 없습니다. 전체에서 별을 눌러 추가하세요.':'일치하는 아티스트가 없습니다.'));return}
 const index=node('div','artistIndex');root.append(index);
 const keys=[...sections.keys()];if(!sections.has(view.letter))view.letter='';
 for(const key of ['',...keys]){
  const b=btn(key||'모두',()=>{view.letter=key;renderLibrary()},null,key===view.letter?'on':'');
  b.setAttribute('aria-pressed',key===view.letter);index.append(b)
 }
 index.scrollLeft=Math.max(0,index.querySelector('.on').offsetLeft-index.clientWidth/2);
 const groups=view.letter?[view.letter]:keys;
 let i=0,g=0,shown=0,grid;
 function more(){
  const end=Math.max(limit,shown+60);
  while(g<groups.length&&shown<end){
   const key=groups[g],section=sections.get(key);
   if(!i){grid=node('div','facetGrid');root.append(node('h3','letterHeading',key),grid)}
   const {first,label,count}=section[i++],tile=node('div','artistTile');
   const b=btn('',()=>openDetail(first,'artist'),null,'facetCard'),pic=node('i');art(pic,first);
   b.holdMenu=()=>collectionMenu(first,'artist');b.append(pic,desc(label,count+'곡'));
   tile.append(b,artistStar(first));grid.append(tile);shown++;
   if(i===section.length){g++;i=0}
  }
  root.dataset.limit=String(shown);
  if(g<groups.length){const b=action(root,'더 보기','down',()=>{b.remove();more()})}
 }
 more();root.scrollTop=top
}
let songFilter='all';
const songFilters={all:'모든 곡',like:'좋아요',artist:'즐겨찾는 아티스트',linked:'가사 있음',absent:'가사 없음',lost:'연결 필요'};
function filterSong(t){
 switch(songFilter){
 case 'like':return likedRecording(t.id);
 case 'artist':return starred(t);
 case 'linked':return !!lyricVersion(t);
 case 'absent':return !lyricVersion(t);
 case 'lost':return t.missing;
 default:return true
 }
}
function filterMenu(){
 const box=sheet('노래 필터','songFilter');
 for(const [key,title] of Object.entries(songFilters)){
  const b=action(box,title,key===songFilter?'check':'note',()=>{
   songFilter=key;closeSheet();renderLibrary()
  });b.dataset.filter=key;b.setAttribute('aria-pressed',key===songFilter)
 }
 box.append(node('p','','정렬 방식은 그대로 유지됩니다. 통합 검색은 필터와 관계없이 보관함 전체를 찾습니다.'))
}
function albumTile(t,count){
 const wrap=node('div','albumTile'),b=btn('',()=>openDetail(t,'album')),pic=node('i');
 b.holdMenu=()=>collectionMenu(t,'album');art(pic,t);b.append(pic,desc(t.album,t.artist+' · '+count+'곡'));
 if(detailLayout())b.querySelector('.desc small').textContent=t.artist;
 const more=node('span','albumMore');more.append(svg('more'));more.tabIndex=0;
 more.setAttribute('role','button');more.setAttribute('aria-label',t.album+' 앨범 메뉴');
 more.onclick=()=>collectionMenu(t,'album');
 more.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();more.click()}};
 wrap.onclick=e=>{if(e.target===wrap)b.click()};wrap.append(b,more);return wrap
}
function releaseNumber(value){
 const text=String(value||'').trim();
 const m=text.match(/^(\d{4})(?:(?:[-./](\d{1,2})(?:[-./](\d{1,2}))?)|(?:(\d{2})(\d{2})?))?(?=$|[Tt\s])/);
 if(!m)return 0;
 const year=+m[1],month=m[2]??m[4],day=m[3]??m[5];
 if(!year)return 0;
 if(month===undefined)return year*10000;
 if(+month<1||+month>12)return 0;
 const days=new Date(Date.UTC(year,+month,0)).getUTCDate();
 if(day!==undefined&&(+day<1||+day>days))return 0;
 return year*10000+month*100+Number(day||0)
}
let dateScan=null,dateSerial=0;
function sortAlbums(all,order,labels=new Map()){
 if(!all.length)return all;
 if(order==='title')return all.sort((a,b)=>collator.compare(a.album,b.album));
 const newest=new Map(),dates=new Map(),wanted=new Set(all.map(albumKey));
 tracks.forEach((t,i)=>{
  if(!inShelf(t)||isDemo(t)!==isDemo(all[0]))return;
  const k=albumKey(t);if(!wanted.has(k))return;
  newest.set(k,i);
  const n=releaseNumber(t.releaseDate);
  if(n>(dates.get(k)||0)){dates.set(k,n);labels.set(k,t.releaseDate)}
 });
 return all.sort((a,b)=>(order==='date'?(dates.get(albumKey(b))||0)-(dates.get(albumKey(a))||0):0)||newest.get(albumKey(b))-newest.get(albumKey(a)))
}
function albumOrdering(root,all,ref,labels){
 const bar=node('div','albumOrder'),choice=node('select'),mode=prefs.artistAlbumOrder||'added';
 choice.id='albumOrder';choice.setAttribute('aria-label','아티스트 앨범 정렬');
 for(const [k,title] of [['added','최근 추가순'],['title','제목순'],['date','발매일순']])choice.add(new Option(title,k));
 choice.value=mode;choice.onchange=()=>{
  const top=root.scrollTop;
  if(!store('prefs',{...prefs,artistAlbumOrder:choice.value})){choice.value=mode;return}
  prefs.artistAlbumOrder=choice.value;
  renderLibrary(false,{top})
 };
 bar.append(node('h3','','앨범'),choice);root.append(bar);
 if(mode==='date'){
  const note=node('small','dateHint','발매일이 없는 앨범은 뒤에 표시합니다.');note.id='dateHint';root.append(note);
  if(!isDemo(ref)&&!dateScan){
   const pending=detailTracks(ref,'artist').filter(t=>!t.missing&&t.releaseDate==null);
   if(pending.length){dateScan={token:++dateSerial,keys:ids(pending),ref:ref.id,pos:0};nextDates()}
  }
 }
 return sortAlbums(all,mode,labels)
}
function nextDates(){
 const job=dateScan,keys=job.keys.slice(job.pos,job.pos+32);job.pos+=keys.length;
 if($('dateHint'))$('dateHint').textContent='발매일 확인 중 · '+job.pos+' / '+job.keys.length;
 send('albumDates',{ids:keys,token:job.token,finish:job.pos===job.keys.length})
}
function receiveDates(m){
 const job=dateScan;if(!job||m&&job.token!==m.token)return;
 if(!m){dateScan=null;if($('dateHint'))$('dateHint').textContent='일부 발매일을 확인할 수 없습니다.';return}
 for(const [key,value] of Object.entries(m.dates)){const t=lookup(key);if(t)t.releaseDate=value}
 if(job.pos<job.keys.length)return nextDates();
 if(inside?.ref===job.ref&&inside.detail==='artist'&&prefs.artistAlbumOrder==='date')renderLibrary(true);
 dateScan=null;
 if(detailLayout()&&tab===1&&!inside&&['newDate','oldDate'].includes(musicOrderFor('albums')))renderLibrary(true);
 if(inside?.detail==='artist'&&inside.ref!==job.ref&&prefs.artistAlbumOrder==='date')renderLibrary(true)
}
function chartItems(key){
 return collection.filter(t=>latestStats[key+'.'+t.id]>0).sort((x,y)=>latestStats[key+'.'+y.id]-latestStats[key+'.'+x.id]||collator.compare(x.title,y.title))
}
function chartRow(track,rank,items,key){
 const b=btn('',()=>startTrack(track,items),null,'chartEntry'),pic=node('i');art(pic,track);
 b.holdMenu=()=>trackMenu(track);
 const score=latestStats[key+'.'+track.id];
 b.append(pic,node('b','rank',String(rank+1)),desc(track.title,track.artist),node('small','',key==='ms'?durationLabel(score):score+'회'));return b
}
function chartPanel(key='count'){
 const box=sheet('내 음악 차트','charts');box.dataset.metric=key;
 const options=group(box);
 for(const [k,name] of [['count','재생 횟수'],['ms','감상 시간']])options.append(btn(name,()=>chartPanel(k),null,k===key?'on':''));
 const items=chartItems(key);
 box.append(node('p','','현재 보관함의 누적 기록 · '+items.length+'곡'));
 let rank=0;pageActions(box,items,t=>box.append(chartRow(t,rank++,items,key)))
}
function chartStrip(root){
 const section=node('section','localChart'),heading=node('h2','','내 음악 차트'),rail=node('div','chartRail'),items=chartItems('count');
 rail.dataset.rail='chart|count';
 heading.append(btn('전체 보기',()=>chartPanel(),'right'));
 section.append(heading,rail);root.append(section);
 if(!items.length){rail.append(node('p','','음악을 들으면 재생 횟수가 많은 곡부터 표시됩니다.'));return}
 for(let i=0;i<Math.min(24,items.length);i+=4){
  const col=node('div','chartColumn');items.slice(i,i+4).forEach((t,j)=>col.append(chartRow(t,i+j,items,'count')));rail.append(col)
 }
}

let pendingListPhoto=null;
function coverSource(camera,apply){
 const token=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
 pendingListPhoto={token,apply};
 send(camera?'listCamera':'listArt',{token})
}
function listComposer(keys,saved={}){
 const box=sheet('새 플레이리스트','newList'),name=node('input'),draft={ids:keys,artId:saved.artId,picture:saved.picture};
 name.placeholder='목록 이름';name.setAttribute('aria-label','목록 이름');name.maxLength=55;name.value=saved.name||'';
 const head=node('div','newListHead'),preview=node('i'),fields=node('div');
 const count=node('small');
 name.refreshMembership=()=>{
  count.textContent=currentMembers(keys).length+'곡 · 이 기기에만 저장';
  for(const b of grid.children)if(deletedRegistrations.has(b.dataset.art))b.remove()
 };
 fields.append(name,count);head.append(preview,fields);box.append(head);
 const sources=group(box);
 function pick(camera){
  coverSource(camera,picture=>{
   draft.picture=picture;delete draft.artId;refresh()
  })
 }
 sources.append(btn('자동',()=>select()),btn('사진',()=>pick(false),'folder'),btn('촬영',()=>pick(true),'camera'));
 const grid=node('div','designGrid');let pos=0;
 function select(artId){
  pendingListPhoto=null;draft.artId=artId;delete draft.picture;refresh()
 }
 function refresh(){
  listPicture(preview,draft);
  for(const b of grid.children)b.setAttribute('aria-pressed',b.dataset.art===draft.artId);
  sources.firstChild.classList.toggle('on',!draft.picture&&!draft.artId)
 }
 function page(){
  const end=Math.min(keys.length,pos+48);
  while(pos<end){
   const key=keys[pos++],t=listArtwork(key);if(!t)continue;
   const b=btn('',()=>select(key)),pic=node('i');art(pic,t);b.append(pic);b.dataset.art=key;b.setAttribute('aria-label',t.title);grid.append(b)
  }
  if(pos<keys.length){const b=action(box,'더 보기','down',()=>{b.remove();page()})}
  refresh()
 }
 const controls=group(box);
 controls.append(btn('취소',closeSheet),btn('저장',()=>saveList(null,name.value,keys,draft),'check','accent'));
 if(keys.length)box.append(node('h3','','수록곡 표지 선택'),grid);
 page();name.refreshMembership()
}
function miniTools(){
 const box=sheet('미니 플레이어','miniTools');
 for(const [k,label,iconName] of [['miniLyrics','가사 열기','words'],['miniQueue','대기열 열기','playlist'],['miniPrev','이전 곡','prev'],['miniMix','셔플','shuffle'],['miniRepeat','반복','repeat'],['more','재생 메뉴','more']]){
  action(box,label,iconName,()=>{closeSheet();$(k).click()})
 }
}
let factsToken=0;
function creditsPanel(t){
 const box=sheet('크레딧과 음질','credits'),token=++factsToken;
 box.append(songBadge(t));const body=node('div');body.id='factsBody';box.append(body);
 body.textContent='기기에서 파일 정보를 읽고 있습니다.';
 body.token=token;body.track=t;
 action(box,'사운드 설정','settings',soundPanel);
 send('facts',{id:t.id,token})
}
function showFacts(data){
 const root=$('factsBody');
 if(!root||data?.token!==root.token||data.id&&data.id!==root.track.id)return;
 const t=root.track;
 if(sheetType==='qualitySummary'){renderQuality(root,data);return}
 root.replaceChildren();
 function fields(label,pairs){
  const list=node('dl','fileFacts');
  for(const [k,v] of pairs)if(v)list.append(node('dt','',k),node('dd','',String(v)));
  root.append(node('h3','',label),list)
 }
 fields('참여자와 앨범',[['아티스트',data.artist||credited(t)],['앨범 아티스트',data.albumArtist],['작곡',data.composer||'정보 없음'],['작사·글 (Writer)',data.writer||'정보 없음'],['저자',data.author],['장르',data.genre||t.genre],['발매일',data.date||t.releaseDate||'정보 없음'],['트랙',data.track]]);
 const codec=data.codec||data.container||'',fmt=sourceFormat(t);
 const pcm=/audio\/raw|audio\/flac|audio\/alac/i.test(codec);
 fields('음원 정보',[['파일 형식',fmt],['오디오 형식',codec||'정보 없음'],['샘플링 주파수',+data.hz>0?Number(data.hz).toLocaleString('ko-KR')+' Hz':'정보 없음'],['비트 깊이',+data.bits>0?data.bits+' bit':null],['채널',+data.channels>0?data.channels+'채널':null],['비트레이트',+data.rate>0?Math.round(data.rate/1000)+' kbps':null]]);
 root.append(node('p','',data.unavailable?'파일에서 일부 정보를 읽지 못했습니다. 연결 상태를 확인하세요.':(pcm?'압축하지 않은 PCM 또는 무손실 형식입니다. ':'')+'파일에 기록된 정보입니다. 실제 출력 음질은 Android의 오디오 처리와 연결 기기에 따라 달라집니다.'))
}
function sourceFormat(t){
 return isDemo(t)?'WAV':formatOf(t).toUpperCase()||'오디오'
}
function formatBadge(t){
 const badge=$('quality'),fmt=sourceFormat(t);
 if(badge.dataset.fmt===fmt)return;
 badge.dataset.fmt=fmt;
 badge.replaceChildren(svg('wave'),document.createTextNode(fmt==='FLAC'||isDemo(t)?'무손실':fmt));
 badge.setAttribute('aria-label',fmt+' · 음원 정보')
}
function mixSpan(mode,left,right,same){
 const shorter=Math.min(left,right);
 if(!mode||shorter<300)return 0;
 if(mode<0)return same||shorter<20000?0:Math.max(1000,Math.min(7000,Math.floor(shorter/25)));
 return Math.min(mode*1000,Math.floor(shorter/2))
}

function qualitySummary(track){
 const box=sheet('음원 정보','qualitySummary'),root=node('div','qualityGrid');
 root.id='factsBody';root.token=++factsToken;root.track=track;
 root.setAttribute('aria-live','polite');box.append(root);
 renderQuality(root,null);
 action(box,'크레딧과 상세 정보','list',()=>creditsPanel(track));
 action(box,'사운드 설정','settings',soundPanel);
 send('facts',{id:track.id,token:root.token});
}
function renderQuality(root,data){
 const unknown=data?'정보 없음':'확인 중…';
 const hz=+data?.hz>0?(Number(data.hz)/1000).toLocaleString('ko-KR',{maximumFractionDigits:3})+' kHz':unknown;
 const bits=+data?.bits>0?data.bits+' bit':unknown;
 const fields=[['파일 형식',sourceFormat(root.track)],['비트 깊이',bits],['샘플링 주파수',hz]];
 root.replaceChildren();
 for(const [key,value] of fields){
  const row=node('div');row.append(node('span','',key),node('b','',value));root.append(row);
 }
 root.append(node('small','',data?.unavailable?'일부 정보를 읽을 수 없습니다.':'원본 파일 기준 · 기기 출력과 다를 수 있습니다.'));
}
