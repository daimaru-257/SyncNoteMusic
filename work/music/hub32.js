// The mix is reproducible for the local calendar day, with no network lookup.
let mixVersion32=0;
function dailyMix32(tracks,version=0,day=localDay()){
 let seed=Number(day.replaceAll('-',''))+version*101;
 const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
 const pools=[[],[],[]];
 for(const t of tracks)pools[likes.has(t.id)?0:stats(t).last?1:2].push(t);
 const result=[];
 while(result.length<Math.min(30,tracks.length)){
  for(const pool of pools){
   if(!pool.length||result.length===30)continue;
   const i=Math.floor(random()*pool.length);result.push(pool[i]);pool[i]=pool[pool.length-1];pool.pop();
  }
 }
 if(version&&result.length>1)result.push(...result.splice(0,version%result.length));
 return result;
}
async function playMix32(tracks){
 const first=tracks[0];if(!first)return;
 if(live(first)){seek(0);start()}else if(!await choose(first))return;
 if(shuffle){shuffle=false;drawOrder()}
 changeQueue(tracks,first);
}
function paintHome32(){
 const root=$('home32'),top=root.scrollTop;
 const available=songs.filter(t=>!hidden31.has(t.id));
 const mix=dailyMix32(available,mixVersion32),t=mix[0];
 root.replaceChildren();
 if(!t){root.append(elementButton('','음악 폴더 추가',()=>send('folder'),'folderPlus'));return}
 const banner=make('div','hero32',''),info=make('div','heroInfo32','');
 banner.style.setProperty('--hero',palette(t));
 const covers=make('div','mixArt32','');
 for(const song of mix.slice(0,3).reverse()){
  const image=make('div','cover','');art(image,song);covers.append(image);
 }
 info.append(make('span','',new Date().toLocaleDateString(preferences40.lang,{month:'short',day:'numeric'})+'  ·  '+count40(mix.length,false)),make('strong','',tr40('오늘의 믹스')),make('div','',t.title+'  ·  '+t.artist));
 const actions=make('div','heroActions32','');
 const play=elementButton('',tr40('믹스 재생'),()=>playMix32(mix),'play');play.id='homePlay32';play.title='대기열을 오늘의 믹스로 교체하고 처음부터 재생합니다.';
 const roll=elementButton('',tr40('다시 섞기'),()=>{
  for(let i=0;i<10;i++){
   const next=dailyMix32(available,++mixVersion32);if(next.some((song,k)=>song!==mix[k]))break;
  }
  paintHome32();
 },'reset');
 roll.disabled=mix.length<2;actions.append(play,roll);
 info.append(actions);banner.append(info,covers);root.append(banner);
 const shortcuts=make('div','shortcuts32','');
 for(const [title,shape,fn] of [['싱크 스튜디오','pen',()=>open30()],['노래방','spark',()=>openSuite31(0)],['재생 기록','reset',()=>openSuite31(4)],['빠른 찾기','search',openFinder32]]){
  shortcuts.append(elementButton('',tr40(title),fn,shape));
 }
 root.append(shortcuts);
 function section(title,tracks,open){
  const head=make('div','head32','');head.append(make('strong','',tr40(title)),elementButton('',tr40('전체 보기'),open));root.append(head);
  const list=make('div','picks32','');
  for(const song of tracks.slice(0,4)){
   const item=elementButton('','',()=>playItem(song,tracks),null,label(song));
   const image=make('span','cover','');art(image,song);
   item.append(image,make('strong','',song.title),make('span','',song.artist));list.append(item);
  }
  root.append(list);
 }
 const recent=available.filter(t=>stats(t).last).sort((a,b)=>stats(b).last-stats(a).last);
 const recentPage=()=>{smartTab='recent';ruleId='';showPage('smart')};
 if(recent.length)section('최근 재생',recent,recentPage);
 const favorites=available.filter(t=>likes.has(t.id));
 if(favorites.length)section('좋아하는 곡',favorites,()=>showPage('favs'));
 section('최근 추가한 곡',available.slice().sort((a,b)=>b.date-a.date),()=>showPage('songs'));
 root.scrollTop=top;
}

function prefPage32(i){
 all('#prefNav32 button').forEach((el,j)=>el.setAttribute('aria-pressed',i===j));
 all('#prefs .pref32').forEach((el,j)=>el.hidden=i!==j);
 $('prefs').scrollTop=0;
}
function commands32(){
 const go=k=>()=>{switchTo('library');showPage(k)};
 const launch=id=>()=>$(id).click();
 return [
  ['시스템 설정','언어 · 접근성 · Windows','settings',()=>system40(),'Ctrl Shift ,'],
  ...commands40(),
  ['오늘의 믹스','좋아요 · 최근 들은 곡 · 새 음악','disc',go('home')],
  ['현재 곡 찾기','지금 재생 중인 노래 · 위치','note',locate32],
  ['싱크 스튜디오','파형 편집 · 자동 싱크 · 보컬 분리','pen',()=>open30(),'Ctrl J'],
  ['사운드 스테이지','노래방 · 음정 · ReplayGain · WASAPI','spark',()=>openSuite31(0),'Ctrl U'],
  ['재생 대기열','순서 바꾸기 · 다음 곡','queue',openQueue],
  ['보관함 도구','음원 정리 · 경로 복구 · CUE · 백업','folder',()=>open35(3),'Ctrl Shift B'],
  ['고급 검색','AND · OR · 제외 · 사용자 태그','search',()=>open35(0)],
  ['음원 분석','품질 · 비슷한 음원 · 오디오 지문','spark',()=>open35(2)],
  ['앨범 완성도','가사 누락 · 트랙 번호 · 표지','disc',()=>open35(1)],
  ['재생 도구','재생 화면 · LP · 스마트 셔플 · 별도 가사 창','sliders',()=>open34(0),'Ctrl Alt P'],
  ['북마크 · 재생 예약','현재 위치 저장 · 음악 알람','queue',()=>open34(1)],
  ['출력 장치 · 자동 EQ','스피커 · 이어폰 · 장르별 설정','tuner',()=>open34(2)],
  ['단축키 변경','키 조합 지정','settings',()=>open34(3)],
  ['설정','재생 · 화면 · 보관함 관리','settings',launch('settings')],
  ['가사 편집기','싱크 시간 보정 · LRC 저장','bubble',()=>switchTo('edit')],
  ['품질 보고서','가사 오류 · 일괄 검사','ok',()=>open30(3)],
  ['온라인 가사 검색','LRCLIB','search',openSearch27,'Ctrl L'],
  ['크게 보기','전체 가사 감상','bubble',()=>switchTo('focus')],
  ['이퀄라이저','EQ · 음향 · 밸런스 · 미디어 키','tuner',launch('eqFromPrefs'),'Ctrl E'],
  ['재생 설정','취침 타이머 · 크로스페이드 · 가사','sliders',launch('soundPrefs')],
  ['창과 가사','미니 플레이어 · 바탕화면','settings',()=>openSettings28()],
  ['백업과 복구','설정 · 가사 · 음원 백업','save',()=>openSettings28('backup28')],
  ['업데이트','GitHub 버전 확인','reset',()=>openSettings28('upgrade28')],
  ['테마 꾸미기','글꼴 · 색상 · 배경 사진','grid',()=>openSuite31(1)],
  ['가상 앨범','곡 선택과 정렬','disc',()=>openSuite31(2)],
  ['중복 관리','파일 검사 · 숨긴 곡 복원','search',()=>openSuite31(3)],
  ['재생 기록','최근 30일 · 날짜별 검색','reset',()=>openSuite31(4)],
  ['청취 통계','감상 시간 · 아티스트','spark',launch('insightsOpen')],
  ['플러그인','JSON 확장 도구','grid',()=>openSuite31(5)],
  ['기기 연동','PC 간 이어 듣기','folder',launch('devicesOpen')],
  ['폴더 추가','음악 폴더 등록','folderPlus',launch('folderAdd')],
  ['사용법','도움말 · 단축키','help',launch('guideBtn')],
  ...Object.entries(categories).map(([k,v])=>[v,'보관함','note',go(k)])
 ];
}
let focus32=0;
function focusResult32(i){
 const buttons=all('#results32 button');
 if(!buttons.length){$('term32').removeAttribute('aria-activedescendant');return}
 focus32=(i+buttons.length)%buttons.length;
 buttons.forEach((b,k)=>b.setAttribute('aria-selected',k===focus32));
 buttons[focus32].scrollIntoView({block:'nearest'});$('term32').setAttribute('aria-activedescendant',buttons[focus32].id);
}
function find32(){
 const query=terms32($('term32').value),root=$('results32');root.replaceChildren();
 const actions=commands32().filter(([name,hint])=>matches32({title:name+' '+tr40(name),artist:hint},query)).map(([name,hint,...rest])=>[tr40(name),tr40(hint),...rest]);
 const tracks=[];
 if(query.length){
  for(const t of songs){if(!hidden31.has(t.id)&&matches32(t,query))tracks.push(t);if(tracks.length===9)break}
 }
 const lists=playlists.map((p,i)=>[p.name,p.ids.length+'곡','queue',()=>{switchTo('library');showPage(i)}]).filter(([name])=>matches32({title:name},query)).slice(0,6);
 let number=0;
 function group(title,items){
  if(!items.length)return;
  root.append(make('h3','',tr40(title)));
  for(const [name,hint,shape,run,key,t] of items){
   const b=elementButton('','',()=>{$('finder32').close();document.body.classList.remove('openSide');run()});
   b.setAttribute('role','option');b.id='option32-'+number++;b.tabIndex=-1;
   const img=make('i',t?'cover':'','');
   if(t)art(img,t);else img.innerHTML=icon(shape);
   const info=make('span','','');info.append(make('strong','',name),make('span','',hint));b.append(img,info);
   if(key)b.append(make('kbd','',key));root.append(b);
  }
 }
 if(query.length){
  const choices=tracks.slice(0,8).map(t=>[t.title,t.artist+' · '+t.album,null,()=>playItem(t,songs.filter(t=>!hidden31.has(t.id))),null,t]);
  if(tracks.length>8)choices.push(['검색 결과 전체 보기',query.join(' '),'search',()=>{switchTo('library');showPage('songs');$('search').value=query.join(' ');fill()}]);
  group(tr40('노래'),choices);
 }
 group(tr40('기능'),actions);group(tr40('플레이리스트'),lists);
 if(!number)root.append(make('p','','일치하는 곡이나 기능이 없습니다.'));
 root.scrollTop=0;focusResult32(0);
}
function openFinder32(){
 if(document.querySelector('dialog[open]'))return;
 $('finder32').showModal();$('term32').value='';find32();$('term32').focus();
}
function init32(){
 setupLibrary32();prefPage32(0);
 $('startHome32').checked=getPref('startHome32',false);
 $('startHome32').onchange=e=>storePref('startHome32',e.target.checked);
 all('#prefNav32 button').forEach((el,i)=>el.onclick=()=>prefPage32(i));
 const prefButtons={theme32:()=>openSuite31(1),album32:()=>openSuite31(2),dup32:()=>openSuite31(3),plugin32:()=>openSuite31(5),backup32:()=>openSettings28('backup28'),upgrade32:()=>openSettings28('upgrade28'),edit32:()=>switchTo('edit'),check32:()=>open30(3)};
 for(const [k,go] of Object.entries(prefButtons))on(k,()=>{$('prefs').close();go()});
 on('quick32',openFinder32);on('exit32',()=>$('finder32').close());
 $('term32').oninput=find32;
 $('term32').onkeydown=e=>{
  if(e.isComposing)return;
  if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();focusResult32(focus32+(e.key==='ArrowDown'?1:-1))}
  if(e.key==='Enter'){e.preventDefault();all('#results32 button')[focus32]?.click()}
 };
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey&&e.code==='KeyP'&&!e.altKey&&!e.repeat&&!document.querySelector('dialog[open]')){e.preventDefault();openFinder32()}
 });
}
