'use strict';
// A frame owns one page. Only explicit, side-effect-free page builders are replayed.
// Legacy tools retain their DOM on nested navigation, never replay a button action.
const settingsPath=[];
let buildingSettings=false,previewUpdate=null;
function rememberSettings(key){
 const page=settingsPath.at(-1),box=$('content');
 if(!page)return;
 page.top=box.scrollTop;
 page.key=key||document.activeElement?.dataset?.setting;
 page.focus=document.activeElement;
}
function settingsCheckpoint(name,type){
 if(!settingsPath.length||buildingSettings||$('shade').hidden)return;
 if(sheetType===type&&$('sheetTitle').textContent===name)return;
 // The restore dialog's cancel callback rebuilds the same selection form.
 if(sheetType==='restoreConfirm'&&type==='restore'&&settingsPath.length>1){
  settingsPath.pop();return
 }
 const page=settingsPath.at(-1);
 rememberSettings();
 if(!page.draw){
  const box=$('content'),children=[...box.childNodes],title=$('sheetTitle').textContent,kind=sheetType,targets=sheetTargets,scroll=box.onscroll;
  page.draw=()=>{const b=sheet(title,kind,targets);b.append(...children);b.onscroll=scroll}
 }
 settingsPath.push({})
}
function settingsFrame(type){
 previewUpdate=null;
 if(!type)settingsPath.length=0;
 const shade=$('shade'),close=$('close'),active=settingsPath.length>0;
 shade.classList.toggle('settingList',active&&['settingsPage','settingChoices'].includes(type));
 if(active===shade.classList.contains('settingView'))return;
 shade.classList.toggle('settingView',active);
 close.replaceChildren(svg(active?'albumBack':'close'));
 close.setAttribute('aria-label',active?'뒤로':'닫기');updateSystemBars()
}
function drawSettingsPage(page){
 buildingSettings=true;
 try{page.draw()}finally{buildingSettings=false}
 const box=$('content');
 if(page.top!=null)box.scrollTop=page.top;
 const el=page.key?[...box.querySelectorAll('[data-setting]')].find(b=>b.dataset.setting===page.key):page.focus;
 if(el&&box.contains(el))el.focus({preventScroll:true})
}
function startSettings(draw){
 settingsPath.length=0;
 const page={draw};settingsPath.push(page);drawSettingsPage(page)
}
function openSetting(key,draw){
 rememberSettings(key);
 const page={draw};settingsPath.push(page);drawSettingsPage(page);enterSettings(1)
}
function backFromSettings(){
 if(!settingsPath.length)return false;
 if(sheetType==='restoreConfirm'){$('content').querySelector('button')?.click();return true}
 if(settingsPath.length<2)return false;
 if(dirty&&(readingBackup||sheetType==='restore'||sheetType==='backupReplace'))resumeBackup(false);
 if(sheetType==='lyricAudit')audit=null;
 settingsPath.pop();drawSettingsPage(settingsPath.at(-1));enterSettings(-1);return true
}
function settingsLink(rows,key,label,detail,draw){
 return settingsRow(rows,key,label,detail,()=>openSetting(key,draw))
}
function settingFlag(rows,key,label,detail,defaultOn=false,after){
 settingsSwitch(rows,key,label,detail,prefs[key]??defaultOn,v=>{
  if(!saveAppearance({[key]:v}))return false;
  after?.();return true
 })
}
function settings(){startSettings(settingsRoot)}

function settingsRoot(){
 const box=sheet('설정','settingsPage');
 let g=settingsSection(box,'보관함');
 settingsRow(g,'folder','음악 폴더 연결','기기, SD 카드 또는 USB에서 음악과 가사를 찾습니다.',()=>{closeSheet();send('folder')});
 settingsLink(g,'library','보관함 관리','음악 추가, 재생목록 가져오기 및 중복 음원 검사',libraryTools);
 settingsLink(g,'organize','보관함 정리','곡 정보와 앨범 표지를 정리합니다.',organizer);
 settingsLink(g,'tabs','홈과 탭 편집','',tabEditor);
 settingsLink(g,'categories','보관함 분류 편집','',categoryEditor);
 settingsLink(g,'pins','고정 항목 편집','',pinEditor);
 settingsLink(g,'records','감상 기록','내 음악 차트 및 날짜별 감상 기록',()=>{
  const rows=settingsSection(sheet('감상 기록','settingChoices'));
  settingsLink(rows,'charts','내 음악 차트','',()=>{chartPanel();send('statistics')});
  settingsLink(rows,'history','날짜별 감상 기록','',dayPanel)
 });
 audioSection(box);
 g=settingsSection(box,'가사');
 settingsLink(g,'lyrics','가사 모양과 미리보기',(prefs.fontsize+' · '+weightName()+' · '+alignName()),lyricPage);
 settingsLink(g,'effects','가사 재생 효과','간주 카운트다운, 원근 효과 및 조작부',()=>{
  const rows=settingsSection(sheet('가사 재생 효과','settingChoices'));
  settingFlag(rows,'cues','간주 카운트다운','다음 가사가 시작될 때까지 남은 시간을 표시합니다.',true,()=>paint(true));
  settingFlag(rows,'lyricDepth','가사 원근 효과','현재 줄에서 멀어질수록 흐리게 표시합니다.',true,()=>paint(true));
  settingFlag(rows,'hideTransport','조작부 자동 숨김','가사를 재생하는 동안 조작부를 숨깁니다.',true)
 });
 g=settingsSection(box,'화면과 조작');
 settingsLink(g,'theme','테마',({system:'시스템 테마',light:'라이트 모드',dark:'다크 모드'})[prefs.appearance||(prefs.dark?'dark':'light')]+' · '+(themes.find(([v])=>v===prefs.theme)||themes[0])[1],themePage);
 settingsLink(g,'motion','모션과 제스처','화면 전환, 표지와 배경, 터치 진동',motionPanel);
 settingsLink(g,'presentation','재생 화면과 탐색','가사 이동, 미니플레이어, 반투명 막대와 메뉴',displayOptions);
 settingFlag(g,'moreContrast','대비 증가','보조 문구와 구분선을 선명하게 표시합니다.');
 settingFlag(g,'screen','재생 화면 켜 두기','재생 화면을 보는 동안 화면이 꺼지지 않게 합니다.');
 settingFlag(g,'split','태블릿 분할 화면','넓은 화면에서 보관함과 플레이어를 함께 표시합니다.',true,()=>{wideLibrary=false;panes();renderLibrary(true)});
 settingsRow(g,'layout',musicLayout()?'편집 중심 화면으로 전환':'감상 중심 화면으로 전환','',changeShell);
 g=settingsSection(box,'저장 공간과 백업');
 settingsLink(g,'backup','백업 및 복구',dates.some(Boolean)?'최근 백업  '+when(Math.max(...dates.filter(Boolean))):'아직 백업이 없습니다.',backups);
 settingsLink(g,'storage','앨범 이미지 캐시','메모리에 보관 중인 이미지 용량 확인',()=>healthPage(true));
 settingsLink(g,'drafts','가사 편집 초안',draftList().length+'개',draftPanel);
 if(tracks.some(t=>!isDemo(t)))settingsLink(g,'audit','가사 일괄 검사','',()=>lyricAudit(tracks));
 g=settingsSection(box,'앱 정보와 진단');
 settingsLink(g,'updates','앱 업데이트','설치 버전 '+releaseState.current+(releaseState.version?' · 새 버전 '+releaseState.version:' · 자동 확인 '+(releaseState.daily?'켬':'끔')),()=>updatePanel());
 settingsLink(g,'health','오류 진단 기록','최근 80건을 이 기기에만 저장합니다.',()=>healthPage(false));
 box.append(node('p','prefFoot','곡명, 파일 경로, 가사와 기기 이름은 진단 기록에 포함되지 않습니다.'))
}
function healthPage(storage){
 const box=sheet(storage?'앨범 이미지 캐시':'오류 진단 기록',storage?'cacheInfo':'healthInfo');
 box.append(node('p','prefFoot','확인 중…'));send('health')
}
function showSettingsHealth(info){
 if(sheetType==='healthInfo')return diagnostics(info);
 if(sheetType!=='cacheInfo')return;
 const box=$('content');box.replaceChildren();
 const g=settingsSection(box,'앨범 이미지 캐시');
 g.append(node('div','prefRow',(info.artCacheBytes/1048576).toFixed(1)+' MB'));
 box.append(node('p','prefFoot','앨범 표지를 빠르게 표시하기 위해 메모리에 보관하는 이미지 용량입니다. 음원과 가사 파일은 포함되지 않습니다.'))
}
function audioSection(box){
 const g=settingsSection(box,'오디오와 재생'),fades=[[-1,'자동'],[0,'끔'],...[2,4,6,8,10].map(n=>[n,n+'초'])];
 settingsLink(g,'fade','크로스페이드',fades.find(([n])=>n===soundSettings.fade)?.[1],()=>settingsChoices('크로스페이드',fades,soundSettings.fade,v=>settingsSound({fade:v}),'자동을 선택하면 곡 길이에 따라 1~7초 동안 겹쳐 재생합니다. 같은 앨범이나 20초 미만 곡에는 자동 효과가 적용되지 않습니다. 구간 반복, 한 곡 반복, 배속 재생 중에는 곡을 겹치지 않습니다.'));
 settingsLink(g,'sound','이퀄라이저',soundSettings.eq?'켬':'끔',equalizerPage);
 settingsSwitch(g,'level','음량 평준화','곡을 분석해 큰 소리를 낮춥니다.',!!soundSettings.level,v=>settingsSound({level:v}));
 settingsSwitch(g,'unplug','이어폰 분리 시 일시 정지','이어폰 연결이 끊어지면 재생을 멈춥니다.',prefs.pauseUnplug!==false,v=>{
  if(!saveSettings({pauseUnplug:v}))return false;
  send('unplug',{enabled:v});return true
 });
 settingsLink(g,'route','출력 기기 싱크',routeLabel||'출력 기기에 맞게 가사 표시 시점을 조절합니다.',syncDevice)
}
function soundPanel(){startSettings(()=>audioSection(sheet('사운드 설정','settingsPage')))}
function themePage(){
 const box=sheet('테마','settingChoices');
 radioGroup(box,'화면 모드','appearance',[['system','시스템 테마'],['light','라이트 모드'],['dark','다크 모드']],prefs.appearance||(prefs.dark?'dark':'light'),v=>saveAppearance({appearance:v,dark:v==='dark'}));
 radioGroup(box,'컬러 테마','theme',themes,prefs.theme||'coral',v=>saveAppearance({theme:v}))
}
function radioGroup(box,name,key,items,current,save){
 const rows=settingsSection(box,name);
 rows.setAttribute('role','radiogroup');rows.setAttribute('aria-label',name);bindRadioKeys(rows);
 for(const [value,label] of items){
  const b=settingsRow(rows,key+'-'+value,label,'',()=>{
   if(b.getAttribute('aria-checked')==='true'||!save(value))return;
   for(const other of rows.children)other.setAttribute('aria-checked',String(other===b))
  });
  b.setAttribute('role','radio');b.setAttribute('aria-checked',String(value===current));
  b.append(node('span','prefDot'))
 }
}

const lyricWeights=[[500,'보통'],[700,'굵게'],[800,'매우 굵게']];
const lyricAlignments=[['auto','자동'],['left','왼쪽'],['center','가운데'],['right','오른쪽']];
const weightName=()=>lyricWeights.find(([v])=>v===prefs.lyricWeight)?.[1]||'매우 굵게';
const alignName=()=>lyricAlignments.find(([v])=>v===prefs.lyricAlign)?.[1]||'자동';
function versePreview(box,style){
 const card=node('div','lyricSample'),caption=node('div','sampleCaption'),line=node('div','sampleLine');
 card.append(caption,line);box.append(card);
 const fit=displayEnabled("Preview")?fitSample(card,caption,line):null;
 let previous,previousId;
 function update(force=false){
  const row=doc.rows[currentRow()];
  if(!force&&row===previous&&previousId===id)return;
  previous=row;previousId=id;
  const sample=row||{text:'Morning light || 모닝 라이트 || 아침 햇살'};
  const [first,...others]=visibleLayers(sample);
  const format=s=>(doc.sub?s:plain(s)).trim()||'♪';
  caption.textContent=(row?'현재 가사':'예시 가사')+' · '+layerNames[first.layer];
  line.replaceChildren(document.createTextNode(format(first.value)));
  for(const part of others){
   const sub=node('small','',format(part.value));sub.dataset.layer=part.layer;line.append(sub)
  }
  const custom=style();applyLyricTypography(line,custom);
  fit?.(caption.textContent,!!custom);
  const voice=partOf(sample.text);
  line.style.textAlign=line.dataset.align!=='auto'?line.dataset.align:prefs.readColumn||voice==='AB'?'center':voice==='B'?'right':'left'
 }
 previewUpdate=update;update(true);return ()=>update(true)
}
function lyricPage(){
 const box=sheet('가사 모양과 미리보기','lyricsPrefs');
 let useSong=false;
 const refresh=versePreview(box,()=>useSong?lyricStyles[id]:null);
 if(displayEnabled("Preview")&&lyricStyles[id]){
  settingsSwitch(settingsSection(box),"compare","이 곡의 모양으로 보기","크기와 정렬을 미리보기에만 적용합니다. 아래 항목은 기본값을 편집합니다.",false,v=>{useSong=v;refresh();return true})
 }
 const save=key=>value=>{
  if(!saveAppearance({[key]:value}))return false;
  refresh();paint(true);return true
 };
 if(!displayEnabled('Preview')&&lyricStyles[id])box.append(node('p','prefFoot','기본 모양 미리보기입니다. 재생 중에는 이 곡에 따로 저장한 크기와 정렬이 우선합니다.'));
 const links=settingsSection(box);
 settingsLink(links,'layers','원문 · 발음 · 번역 표시','주 가사  '+layerNames[layerPrefs().lead],layerPanel);
 if(song)settingsLink(links,'songStyle','이 곡의 가사 모양',lyricStyles[id]?'곡별 설정 사용 중':'기본값 사용 중',styleForSong);
 for(const [key,label,items,current] of [
  ['fontsize','기본 크기',[20,24,28,32].map(n=>[n,String(n)]),prefs.fontsize],
  ['lyricWeight','굵기',lyricWeights,prefs.lyricWeight||800],
  ['lyricAlign','기본 정렬',lyricAlignments,prefs.lyricAlign||'auto']
 ]){
  const section=settingsSection(box,label),g=group(section),choose=save(key);
  g.setAttribute('role','group');g.setAttribute('aria-label',label);
  for(const [v,text] of items){
   const b=btn(text,()=>{
    if(!choose(v))return;
    for(const item of g.children){item.classList.toggle('on',item===b);item.setAttribute('aria-pressed',item===b)}
   },null,v===current?'on':'');
   b.dataset.setting=key+'-'+v;b.setAttribute('aria-pressed',v===current);g.append(b)
  }
 }
 box.append(node('p','prefFoot','자동 정렬은 듀엣 파트에 따라 달라집니다. 한 열로 읽을 때는 가운데에 표시합니다.'))
}


function settingsSection(box,name){
 const section=node('section','prefSection'),rows=node('div','prefRows');
 if(name)section.append(node('h3','',name));
 section.append(rows);box.append(section);
 return rows
}
function settingsRow(rows,key,label,detail,run){
 const b=btn('',run,null,'prefRow'),copy=node('span','prefCopy');
 b.type='button';b.dataset.setting=key;
 copy.append(node('span','prefName',label));
 if(detail)copy.append(node('span','prefNote',detail));
 b.append(copy);rows.append(b);
 return b
}
function settingsSwitch(rows,key,label,detail,value,apply){
 const b=settingsRow(rows,key,label,detail,()=>{
  const next=b.getAttribute('aria-checked')!=='true';
  if(apply(next))b.setAttribute('aria-checked',String(next))
 });
 b.setAttribute('role','switch');b.setAttribute('aria-checked',String(value));
 const knob=node('span','prefTrack');knob.setAttribute('aria-hidden','true');b.append(knob)
}
function settingsChoices(name,items,current,save,help){
 const box=sheet(name,'settingChoices');
 radioGroup(box,'','choice',items,current,save);
 box.append(node('p','prefFoot',help))
}
function settingsSound(changes){
 const next={...soundSettings,...changes};
 if(!store('audioPrefs',next))return false;
 soundSettings=next;send('sound',next);return true
}
function equalizerPage(){
 const y=sheetType==='sound'?$('content').scrollTop:0,box=sheet('이퀄라이저','sound'),s={...soundSettings,bands:soundSettings.bands.slice()};
 const update=()=>{
  const index=[...box.querySelectorAll('button,input')].indexOf(document.activeElement);
  const saved=settingsSound({eq:s.eq,bands:s.bands.slice()});
  equalizerPage();
  box.querySelectorAll('button,input')[index]?.focus({preventScroll:true});return saved
 };
 const rows=settingsSection(box);
 settingsSwitch(rows,'eq','이퀄라이저','',s.eq,v=>{s.eq=v;return update()});
 box.append(node('h3','','프리셋'));
 const presets=group(box);
 for(const [label,bands] of [['기본',[0,0,0,0,0]],['저음',[5,3,0,-1,0]],['보컬',[-2,0,3,3,1]],['선명하게',[0,-1,1,3,4]]]){
  presets.append(btn(label,()=>{s.bands=bands;s.eq=true;update()},null,s.eq&&String(s.bands)===String(bands)?'on':''));
 }
 ['60 Hz','230 Hz','910 Hz','3.6 kHz','14 kHz'].forEach((hz,i)=>{
  const row=node('label','band'),slider=node('input'),val=node('b','',s.bands[i]+' dB');
  slider.type='range';slider.setAttribute('aria-label',hz);slider.min=-10;slider.max=10;slider.value=s.bands[i];slider.disabled=!s.eq;
  slider.oninput=()=>{val.textContent=slider.value+' dB'};
  slider.onchange=()=>{s.bands[i]=Number(slider.value);update()};
  row.append(node('span','',hz),slider,val);box.append(row);
 });
 box.append(node('p','','기기의 지원 대역에 맞춰 적용합니다.'));
 box.scrollTop=y;
}


// Navigation, playback and lyric preferences use the same backing store
// and the same back stack as the other settings pages.
const presentationOptions=[
 ['Flow','가사 부드럽게 이동','다음 가사까지 남은 시간에 따라 이동 속도를 조절합니다.'],
 ['Preview','실제 가사 폭으로 미리보기','재생 중인 가사와 줄바꿈을 맞추고 축소 비율을 표시합니다.'],
 ['Dock','스크롤할 때 탭 접기','세로 화면에서 아래로 읽는 동안 재생과 검색을 남깁니다.'],
 ['Undo','대기열 변경 취소 표시','순서를 바꾸거나 곡을 뺀 뒤 6초 동안 바로 취소할 수 있습니다.'],
 ['Groups','재생 메뉴 간소화','자주 쓰는 기능을 먼저 보여 주고 나머지는 그룹으로 묶습니다.'],
 ['Glass','반투명 막대','배경색을 은은하게 비춥니다. 절전 및 대비 설정이 우선합니다.']
];
function displayEnabled(name){return prefs['display'+name]!==false}
function displayOptions(){
 const box=sheet('재생 화면과 탐색','settingsPage'),rows=settingsSection(box);
 for(const [key,label,detail] of presentationOptions)settingFlag(rows,'display'+key,label,detail,true,refreshPresentation)
}
function refreshPresentation(){
 document.body.classList.toggle('solidBars',!displayEnabled('Glass'));
 expandTabs()
}
let settingsMotion=null;
function enterSettings(direction){
 settingsMotion?.cancel();
 if(!direction||quietMotion()||document.hidden||!settingsPath.length)return;
 const el=$('content'),d=direction*Math.min(82,el.clientWidth*.18);
 settingsMotion=el.animate([{opacity:.46,transform:'translateX('+d+'px)'},{opacity:1,transform:'none'}],motionTiming(270))
}
function bindSettingSwipe(){
 const el=$('content');
 let contact;
 el.addEventListener('pointerdown',e=>{
  contact=null;
  if(!e.isPrimary||e.button!==0||prefs.gestures===false||settingsPath.length<2||
     !['settingsPage','settingChoices','lyricsPrefs'].includes(sheetType)||e.target.closest('input,textarea,select,[role=slider]'))return;
  const rect=el.getBoundingClientRect();
  if(e.clientX-rect.left<=42)contact={id:e.pointerId,x:e.clientX,y:e.clientY,page:settingsPath.at(-1)}
 },true);
 el.addEventListener('pointermove',e=>{
  if(contact?.id===e.pointerId&&Math.abs(e.clientY-contact.y)>28)contact=null
 });
 el.addEventListener('pointercancel',()=>contact=null);
 el.addEventListener('pointerup',e=>{
  const start=contact;contact=null;
  if(!start||e.pointerId!==start.id||settingsPath.at(-1)!==start.page||e.clientX-start.x<74||Math.abs(e.clientY-start.y)>28)return;
  const prevent=ev=>{if(ev.detail){ev.preventDefault();ev.stopImmediatePropagation()}};
  document.addEventListener('click',prevent,true);
  setTimeout(()=>document.removeEventListener('click',prevent,true),120);
  backFromSettings()
 })
}
// The Android host reports IME visibility separately from window orientation.
// On pre-30 devices fall back to measuring the focused editor's height loss.
let nativeKeyboard=null,normalHeight=innerHeight,normalWidth=innerWidth;
function updateInputLayout(visible){
 if(typeof visible==='boolean')nativeKeyboard=visible;
 const edit=document.activeElement?.matches('input:not([type=range]),textarea,[contenteditable=true]');
 if(Math.abs(normalWidth-innerWidth)>24){normalHeight=innerHeight;normalWidth=innerWidth}
 if(!edit||innerHeight>normalHeight)normalHeight=innerHeight;
 const on=nativeKeyboard??(edit&&normalHeight-innerHeight>105);
 document.body.classList.toggle('typing',!!on);
 if(on)expandTabs()
}
document.addEventListener('DOMContentLoaded',()=>{
 bindSettingSwipe();
 for(const name of ['resize','focusin','focusout'])window.addEventListener(name,()=>updateInputLayout());
 const query=$('query');
 query.addEventListener('focus',()=>{
  if(quietMotion()||!musicLayout())return;
  $('searchbox').animate([{opacity:.6,transform:'translateY(4px)'},{opacity:1,transform:'none'}],motionTiming(220))
 });
 updateInputLayout()
});

function expandTabs(){document.body.classList.remove('compactTabs')}
function bindCompactTabs(){
 const mini=$('mini'),shelf=$('shelf'),body=document.body;
 const tabs=iconBtn('hamburger','탭 펼치기',()=>{expandTabs();$('dest-'+musicDestination())?.focus({preventScroll:true})});
 tabs.id='expandNavigation';tabs.setAttribute('aria-controls','musicNav');
 const search=iconBtn('navFind','보관함 검색',()=>{expandTabs();visitMusic('search');$('query').focus()});
 search.id='compactSearch';mini.prepend(tabs);mini.append(search);
 let mark=shelf.scrollTop;
 const eligible=()=>displayEnabled('Dock')&&musicLayout()&&!splitView()&&!mini.hidden&&mini.clientWidth>=318&&
   matchMedia('(orientation:portrait) and (max-width:700px) and (min-height:551px)').matches&&
   $('searchbox').hidden&&$('shade').hidden&&loopA<0&&!$('musicNav').querySelector(':focus-visible')&&!quietMotion();
 shelf.addEventListener('scroll',()=>{
  const y=Math.max(0,shelf.scrollTop);
  if(y<32||!eligible()){mark=y;expandTabs();return}
  if(y>80&&y-mark>=36){
   if(!body.classList.contains('compactTabs')){
    const current=$('dest-'+musicDestination());
    const symbol=current?.querySelector('svg')?.cloneNode(true);
    if(symbol)tabs.replaceChildren(symbol);
    tabs.setAttribute('aria-label',(current?.getAttribute('aria-label')||'탭')+' · 탭 펼치기');
    body.classList.add('compactTabs')
   }
   mark=y
  }else if(mark-y>=16){expandTabs();mark=y}
  else if(body.classList.contains('compactTabs'))mark=Math.max(mark,y);
  else mark=Math.min(mark,y)
 },{passive:true});
 const reset=()=>{mark=shelf.scrollTop;expandTabs()};
 new MutationObserver(reset).observe(mini,{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(reset).observe($('searchbox'),{attributes:true,attributeFilter:['hidden']});
 window.addEventListener('resize',reset);
 window.addEventListener('resize',()=>{if(sheetType==='lyricsPrefs')previewUpdate?.(true)});
 document.fonts?.addEventListener('loadingdone',()=>{if(sheetType==='lyricsPrefs')previewUpdate?.(true)});
 refreshPresentation()
}
function fitSample(card,caption,line){
 const windowBox=node('div','sampleViewport');
 line.replaceWith(windowBox);windowBox.append(line);
 let frame;
 return (label,custom)=>{
  if(!displayEnabled('Preview'))return;
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{
   if(!line.isConnected)return;
   const row=$('lines').querySelector('button[data-index]:not(.cloze)');
   const scope=custom?'이 곡':'기본값';
   const size=windowBox.clientWidth;
   const style=row?.offsetWidth?getComputedStyle(row):null;
   let width=style?parseFloat(style.width):0;
   if(style?.boxSizing==='border-box')for(const key of ['paddingLeft','paddingRight','borderLeftWidth','borderRightWidth'])width-=parseFloat(style[key])||0;
   const fit=width>0&&size>0?Math.min(1,size/width):1;
   line.style.width=width>0?width+'px':'100%';
   line.style.whiteSpace=style?.whiteSpace||'pre-wrap';
   line.style.textWrap=style?.textWrap||'';
   line.style.wordBreak=style?.wordBreak||'keep-all';
   line.style.overflowWrap=style?.overflowWrap||'anywhere';
   line.style.lineHeight=prefs.readColumn?'1.4':'1.34';
   line.style.transform='scale('+fit+')';
   windowBox.style.height=Math.ceil(line.offsetHeight*fit)+'px';
   caption.textContent=label+' · '+scope+(width>0?' · 재생 폭 '+Math.round(width)+'px'+(fit<.999?' ('+Math.round(fit*100)+'%)':''):' · 예시 폭')
  })
 }
}
function organizeTools(box){
 if(!musicLayout()||!displayEnabled('Groups'))return;
 const primary=[...box.querySelectorAll('[data-main-tool]')];
 const headingStart=box.querySelector('h3.menuSection');
 const extra=node('details','toolGroup');extra.append(node('summary','','기타 재생 도구'));
 if(headingStart){
  const first=box.querySelector(':scope > .action');
  for(let b=first;b&&b!==headingStart;){const n=b.nextElementSibling;if(!b.dataset.mainTool)extra.append(b);b=n}
  headingStart.before(...primary)
 }
 for(const heading of [...box.querySelectorAll('h3.menuSection')]){
  const panel=node('details','toolGroup'),label=node('summary','',heading.textContent);
  panel.append(label);heading.replaceWith(panel);
  while(panel.nextElementSibling&&!panel.nextElementSibling.matches('h3.menuSection'))panel.append(panel.nextElementSibling);
 }
 if(extra.children.length>1)box.append(extra)
}
let orderUndoTimer;
function offerOrderUndo(message){
 const token=queueHistory.at(-1);
 if(!displayEnabled('Undo')||!token)return;
 const keys=queue.slice(),track=id,random=shuffled;
 const box=$('toast');
 toast(message||'대기열 변경');
 clearTimeout(timer);clearTimeout(orderUndoTimer);
 const remove=()=>{if(box.contains(undo)){box.replaceChildren();box.hidden=true}};
 const undo=btn('실행 취소',()=>{
  remove();
  if(!displayEnabled('Undo')||token!==queueHistory.at(-1)||id!==track||random!==shuffled||keys.length!==queue.length||keys.some((k,i)=>queue[i]!==k))return toast('대기열이 다시 변경되었습니다.');
  undoQueue(true)
 },null,'orderUndo');
 box.append(undo);orderUndoTimer=setTimeout(remove,6000)
}
function bindRadioKeys(rows){
 if(!rows.getAttribute('aria-label'))rows.setAttribute('aria-label',$('sheetTitle').textContent);
 rows.addEventListener('keydown',event=>{
  const choices=[...rows.querySelectorAll('[role=radio]:not(:disabled)')],n=choices.indexOf(event.target);
  if(n<0)return;
  const at={ArrowDown:n+1,ArrowRight:n+1,ArrowLeft:n-1,ArrowUp:n-1,Home:0,End:choices.length-1}[event.key];
  if(at==null)return;
  event.preventDefault();const next=choices[(at+choices.length)%choices.length];next.focus();next.click()
 })
}
document.addEventListener('DOMContentLoaded',bindCompactTabs);

