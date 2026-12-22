function sheet(title){
 show('sheetTitle',title);const box=$('sheetBody');box.replaceChildren();
 if(!$('sheet').open)$('sheet').showModal();
 box.scrollTop=0;return box;
}
function saveLists(){storePref('playlists',playlists);fill()}
function editPlaylist(i=null,items=[]){
 const existing=i===null?null:playlists[i],box=sheet(existing?'플레이리스트 관리':'새 플레이리스트');
 const input=make('input','','');input.maxLength=50;input.value=existing?.name||'';input.placeholder='목록 이름';box.append(input);
 const apply=()=>{
    const name=input.value.trim();if(!name){input.focus();return}
    if(existing)existing.name=name;
    else playlists.push({name,ids:items.map(t=>t.id)});
    $('sheet').close();saveLists();
    if(!existing&&!items.length){showPage(playlists.length-1);pickSongs(playlists.at(-1))}
    else toast('플레이리스트를 저장했습니다.');
 };
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)apply()};
 box.append(elementButton('primary','저장',apply,'ok'));
 if(existing){
  box.append(elementButton('','곡 선택',()=>pickSongs(existing),'plus'));
  box.append(elementButton('','목록 삭제',()=>{
   if(!confirm('이 목록을 삭제할까요? 원본 음악 파일은 유지됩니다.'))return;
   playlists.splice(i,1);$('sheet').close();showPage('albums');saveLists();
  },'close'));
 }
 input.focus();
}
function pickSongs(pl){
 const box=sheet(pl.name+' · 곡 선택'),selected=new Set(pl.ids);
 const save=elementButton('primary','선택 완료',()=>{pl.ids=[...selected];saveLists();$('sheet').close()},'ok');box.append(save);
 for(const t of songs){
  const b=elementButton(selected.has(t.id)?'chosen':'',label(t),()=>{
   if(selected.has(t.id))selected.delete(t.id);else selected.add(t.id);
   b.classList.toggle('chosen',selected.has(t.id));
  },'note');box.append(b);
 }
}
function options(items,data,pl){
 const t=items[0],box=sheet(items.length===1?t.title:items.length+'곡');
 function action(name,fn,k){box.append(elementButton('',tr40(name),()=>{$('sheet').close();fn()},k))}
 action('지금 재생',async()=>{if(live(t))start();else if(!await choose(t))return;changeQueue(items.length===1?data:items,t)},'play');
 action('다음에 재생',()=>insertSongs(items,false),'queue');
 action('대기열 맨 뒤에 추가',()=>insertSongs(items,true),'plus');
 action('사용자 태그 관리',()=>open35(0,items),'pen');
 if(!hasDemo(t))action('파일 정리 미리보기',()=>open35(3,items),'folder');
 if(items.length===1)action(likes.has(t.id)?'좋아요 취소':'좋아요',()=>heart(t),'heart');
 if(!hasDemo(t)){
  const keys=items.map(t=>t.id).join(',');
  action(items.length>1?'태그 · 표지 일괄 편집':'태그 · 앨범 아트 편집',()=>openTag28(items),'pen');
  if(items.length===1&&t.cover)action('현재 표지 이미지 추출',()=>export28(t),'save');
  if(items.length===1)action('가사 · 음원 복구 기록',()=>openSettings28('backup28',t),'reset');
  action(items.length>1?'앨범 표지 변경':'곡 표지 변경',()=>send('cover:'+keys),'disc');
  if(items.some(x=>x.customCover))action('기본 표지로 복원',()=>send('uncover:'+keys),'reset');
 }
 if(items.length===1){
  action('앨범 상세',()=>showPage('albums',{name:t.album,key:albumKey(t)}),'disc');
  action('아티스트 상세',()=>artist34(names34(t)[0]),'person');
 }
 if(pl)action('이 목록에서 빼기',()=>{const ids=new Set(items.map(t=>t.id));pl.ids=pl.ids.filter(id=>!ids.has(id));saveLists()},'minus');
 box.append(make('p','','플레이리스트에 추가'));
 for(const list of playlists)action(list.name,()=>{list.ids=[...new Set([...list.ids,...items.map(x=>x.id)])];saveLists();toast('목록에 추가했습니다.')},'queue');
 action('새 플레이리스트',()=>editPlaylist(null,items),'plus');
}
function prefs(){
 const list=$('sources');list.replaceChildren();
 function source(name,i){
  const item=make('div','source','');item.append(make('span','',name),elementButton('bare','',()=>{
   if(!confirm('보관함에서만 제외할까요? 원본 파일은 유지됩니다.'))return;
   send('remove:'+i);
  },'close','보관함에서 제외'));list.append(item);
 }
 rootPaths.forEach(source);if(fileCount)source('개별 음원 '+fileCount+'개',-1);
 if(!list.childElementCount)list.textContent=tr40('등록된 폴더가 없습니다.');
 $('demoToggle').hidden=!localSongs.length;show('demoToggle',tr40(showDemo?'내 보관함으로':'데모 둘러보기'));
}
function catalog(m){
 scanning=false;reset35();rootPaths=m.roots;fileCount=m.files;
 const prior=new Map(localSongs.map(t=>[t.id,t]));
 localSongs=m.chunks?chunks35.concat(m.songs):m.songs;chunks35=[];
 for(const t of localSongs)if(prior.get(t.id)?.manual)t.manual=prior.get(t.id).manual;
 prefs();dropWarm();
 if(m.action40&&m.ids40?.length){
  incoming40=incoming40.then(()=>import40(m)).catch(e=>toast(e.message));return;
 }
 if(m.selected==='tags'){
   if(!showDemo){
    songs=localSongs;
    for(const t of songs){
     const prev=prior.get(t.id),note=prev&&noteFor(prev);
     if(note&&prev.lyric===t.lyric)note.rev=revision(t);
    }
    stash();nowTrack=findById(nowTrack?.id)||nowTrack;
    const remap=a=>a.map(t=>findById(t.id)).filter(Boolean);
    queue=remap(queue);deck=remap(deck);step=Math.max(0,deck.findIndex(live));orderHistory.length=0;
    if(nowTrack)setTrack();if(subPage&&page==='albums')showPage(page);else fill();
   }
   render(true);return;
 }
 if(m.selected==='art'&&!showDemo&&nowTrack&&localSongs.some(t=>live(t)&&revision(t)===revision(nowTrack))){
    songs=localSongs;nowTrack=findById(nowTrack.id)||nowTrack;
    const sync=a=>a.map(t=>findById(t.id)||t);
    queue=sync(queue);deck=sync(deck);setTrack();fill();return;
 }
 if(m.missing)toast('연결되지 않은 음악 폴더가 있습니다. 설정에서 확인해 주세요.');
 if(!nowTrack&&localSongs.length&&!m.selected&&resumeSession28())return;
 if(!localSongs.length){
   if(!nowTrack||(!dirty&&!showDemo))useCollection(true);
   else fill();
   if(m.selected==='added')toast('이 폴더에서 지원하는 음원을 찾지 못했습니다.');
   return;
 }
 if(!nowTrack||((showDemo||m.selected&&!['refresh','added'].includes(m.selected))&&confirmReplace())){
   const selected=localSongs.some(t=>t.id===m.selected)?m.selected:getPref('lastTrack','');
   useCollection(false,selected,false);
 }else if(!showDemo){
   songs=localSongs;const cur=findById(nowTrack.id);
   if(!cur&&!dirty){useCollection(false);return}
   if(cur){
     const changed=revision(cur)!==revision(nowTrack);
     if(changed&&!dirty&&!$('single').open&&!$('editor').open)choose(cur,!audio.paused,msNow(),true);
     else if(!changed){nowTrack=cur;setTrack()}
   }
   changeQueue(songs,nowTrack);fill();
 }else fill();
}
function onMessage(e){
 const m=e.data;
 if(m==='saved'||m==='cancelled'){
   if(m==='saved'){
    if(pendingKey===nowTrack.id&&pendingLrc===exportLyrics(doc,delta)){
      finishDraft(pendingKey);
      dirty=false;
      if(!isDemo){
        doc=parseLyrics(pendingLrc);delta=0;rememberOffset();drawList();
      }
      fill();
    }
    toast('LRC 파일을 저장했습니다.');render(true);
   }
   pendingLrc='';return;
 }
 switch(m.type){
 case 'lyrics40':standalone40(m);break;
 case 'chunk35':if(m.first)chunks35=[];chunks35.push(...m.items);break;
 case 'catalog':catalog(m);if(!testing&&m.selected!=='art'&&m.selected!=='tags')snapshotPrefs28().catch(()=>{});break;
 case 'scanning':scanning=true;show('demoTag','읽는 중');$('demoTag').hidden=false;break;
 case 'notice':scanning=false;toast(m.message);fill();break;
 case 'linked':{
   const t=findById(m.key);if(t){t.lyric=m.lyric;t.revision=m.revision;t.manual=null;dropWarm();if(live(t))lyricName=m.lyric;fill()}break;
 }
 case 'full':isFull=m.full;buttonIcon('full',isFull?'shrink':'expand',isFull?'전체 화면 종료 (Esc)':'전체 화면 (F11)');break;
 }
}
function startLibrary(){
 applyTheme(theme);drawOrder();
 bridge.addEventListener('message',onMessage);
 $('volume').value=getPref('volume',70);volume();updateVolume();updatePlay();
 all('[data-go]').forEach(el=>el.onclick=()=>switchTo(el.dataset.go));
 all('[data-theme]').forEach(el=>el.onclick=()=>applyTheme(el.dataset.theme));
 all('[data-page]').forEach(el=>el.onclick=()=>showPage(el.dataset.page));
 all('[data-heart]').forEach(el=>el.onclick=()=>heart(nowTrack));
 all('[data-add]').forEach(el=>el.onclick=()=>{if(nowTrack)options([nowTrack],queue)});
 $('order').onchange=()=>{$('shelf').scrollTop=0;fill()};
 on('gridView',()=>{grid=true;fill()});on('listView',()=>{grid=false;fill()});
 on('upLevel',()=>showPage(page));on('groupPlay',async()=>{
   if(!listing.length)return;
   const t=listing[0];if(live(t)){seek(0);start()}else if(!await choose(t))return;
   changeQueue(listing,t);
 });
 on('makeList',()=>editPlaylist());on('groupEdit',()=>editPlaylist(page));on('queueBtn',openQueue);
 on('menu',()=>document.body.classList.toggle('openSide'));
 $('browse').addEventListener('click',e=>{if(!e.target.closest('#menu'))document.body.classList.remove('openSide')});
 on('settings',()=>{prefs();$('prefs').showModal()});on('rescan',()=>{$('prefs').close();send('refresh')});
 on('manageFolder',()=>{$('prefs').close();send('folder')});
 on('folderAdd',()=>send('folder'));on('fileAdd',()=>send('files'));on('music',()=>send('files'));
 on('guideBtn',()=>{$('prefs').close();$('guide').showModal()});on('demoToggle',()=>{$('prefs').close();switchDemo()});
 on('example',()=>{$('guide').close();if(confirmReplace())useCollection(true)});
 on('editorBack',()=>switchTo(lastMode));on('toNow',()=>switchTo('now'));on('artSwap',()=>switchTo(mode==='now'?'focus':'now'));
 on('full',()=>{if(!isFull&&mode!=='focus')switchTo('focus');send('fullscreen')});
 on('quickSave',()=>$('save').click());
 on('prior',()=>skip(-1));on('following',()=>skip(1));on('shuffle',()=>{shuffle=!shuffle;changeQueue(queue,nowTrack);drawOrder()});
 on('repeatAll',()=>{repeatMode=(repeatMode+1)%3;drawOrder()});
 on('mainPlay',()=>{if(duration)toggle();else if(!scanning)send('files')});
 on('mainMute',()=>$('mute').click());
 initListening();initInsights();initStudio();initAudioTools();initMaker();initWords();bindAudio();
 $('mainVol').oninput=e=>{$('volume').value=e.target.value;audio.muted=false;volume();updateVolume()};
 $('position').oninput=e=>seek(duration*e.target.value/10000);
 $('fSpeed').innerHTML=$('speed').innerHTML;
 $('fSpeed').onchange=()=>{$('speed').value=$('fSpeed').value;$('speed').onchange()};
 $('speed').addEventListener('change',()=>$('fSpeed').value=$('speed').value);
 for(const [id,key] of Object.entries({minus:'earlier',plus:'later',fBack:'back',fForward:'forward',fLoop:'loop'}))on(id,()=>{$(key).click();render(true)});
 $('lyricsInput').onchange=e=>{openLyrics(e.target.files[0]);e.target.value=''};on('lyrics',()=>$('lyricsInput').click());
 document.addEventListener('dragover',e=>{e.preventDefault();if(draggedTrack)return;document.body.classList.add('drag')});
 document.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('drag')});
 document.addEventListener('drop',e=>{
    e.preventDefault();document.body.classList.remove('drag');if(draggedTrack){draggedTrack=null;return}
    if($('syncMaker').open){if($('syncMaker').dataset.phase==='input')makerFile(e.dataTransfer.files[0]);return}
    if(document.querySelector('dialog[open]'))return;
    const files=Array.from(e.dataTransfer.files);
    if(files.length===1&&/\.(txt|srt|vtt|lrc|ttml|ass|yrc)$/i.test(files[0].name))openLyrics(files[0]);
    else try{bridge.postMessageWithAdditionalObjects('drop',files)}catch{toast('음원 추가 버튼으로 파일을 선택해 주세요.')}
 });
 document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.target.matches('textarea,input,select'))return;
  if(e.key==='Escape'&&!document.body.classList.contains('big')){
    if(document.body.classList.contains('openSide'))document.body.classList.remove('openSide');
    else if(isFull)send('fullscreen');
    else if(mode!=='library')switchTo(mode==='edit'?lastMode:mode==='focus'?'now':'library');
    else if(subPage)showPage(page);
  }
  if(e.key==='F11'&&mode!=='edit'){e.preventDefault();$('full').click()}
  if(e.ctrlKey&&e.key==='ArrowRight'){e.preventDefault();skip(1)}
  if(e.ctrlKey&&e.key==='ArrowLeft'){e.preventDefault();skip(-1)}
  if(e.ctrlKey&&e.key.toLowerCase()==='s'){e.preventDefault();$('save').click()}
  if(e.ctrlKey&&e.key.toLowerCase()==='o'){e.preventDefault();send('files')}
  if(e.ctrlKey&&e.key.toLowerCase()==='f'){e.preventDefault();switchTo('library');document.body.classList.add('openSide');$('search').focus()}
 },true);
 new ResizeObserver(drawFocus).observe($('focusWave'));
 initMedia26();initLinks27();initDesk28();initManage28();initLab30();init31();init32();init34();init35();init40();
 send('init');
}
