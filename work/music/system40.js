const preferences40={lang:'ko',contrast:false,motion:false,reader:true,...getPref('system40',{})};
const status40=s=>show('notice40',tr40(s));
function refresh40(){
 document.body.classList.toggle('contrast40',!!preferences40.contrast);
 document.body.classList.toggle('motion40',!!preferences40.motion);
 $('announce40').setAttribute('aria-live',preferences40.reader?'polite':'off');
 for(const k of ['contrast','motion','reader'])$(k+'40').checked=!!preferences40[k];
 $('language40').value=preferences40.lang;
 translate40();updatePlay();
}
function panel40(n){
 all('#tabs40 button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
 all('#system40 section').forEach((s,i)=>{s.hidden=i!==n;if(!s.hidden)s.scrollTop=0});
 status40('');
 if(n===2)listPackages40();
 if(n===3)native28('report40').then(renderReport40).catch(e=>status40(e.message));
}
function renderReport40(s){show('report40',JSON.stringify(JSON.parse(s),null,2))}
async function system40(n=0){
 panel40(n);
 if(!$('system40').open)$('system40').showModal();
 try{
  const r=await native28('system40');
  $('restore40').disabled=!r.rollback;
  $('associate40').checked=r.bound;$('menus40').checked=r.menus;
  for(const id of ['register40','menus40','associate40'])$(id).disabled=r.portable;
  show('installation40',tr40(r.portable?'휴대용 모드에서는 파일 연결을 변경할 수 없습니다.':r.installed?'현재 사용자에게 설치됨':'일반 실행 파일 · 등록한 뒤 파일을 옮기면 다시 등록하세요.'));
  renderReport40(r.report);
 }catch(e){status40(e.message)}
}
function init40(){
 document.documentElement.dataset.ready40='1';captureLanguage40();refresh40();
 on('systemPrefs40',()=>{$('prefs').close();system40()});
 on('close40',()=>$('system40').close());
 all('#tabs40 button').forEach((b,i)=>b.onclick=()=>panel40(i));
 $('language40').onchange=e=>{preferences40.lang=e.target.value;storePref('system40',preferences40);refresh40();fill();updatePlay()};
 for(const k of ['contrast','motion','reader'])$(k+'40').onchange=e=>{
  preferences40[k]=e.target.checked;storePref('system40',preferences40);refresh40()
 };
 on('updates40',()=>{$('system40').close();openSettings28('upgrade28')});
 function call(id,op,extra=()=>({}),success=()=>status40('적용했습니다.')){
  on(id,async()=>{const b=$(id);b.disabled=true;try{const r=await native28(op,extra());if(r)success(r)}catch(e){status40(e.message)}finally{b.disabled=false}});
 }
 call('restore40','rollback40',undefined,()=>{});
 call('register40','integrate40',()=>({art:$('associate40').checked,name:$('menus40').checked?'yes':'no'}));
 call('default40','defaults40',undefined,()=>{});
 call('save40','export40',undefined,()=>status40('저장했습니다.'));
 call('clear40','clear40',undefined,r=>{renderReport40(r);status40('기록을 지웠습니다.')});
 for(const [event,name] of [['error','render'],['unhandledrejection','promise']])window.addEventListener(event,()=>native28('event40',{name}).catch(()=>{}));
 document.addEventListener('error',e=>{if(e.target instanceof HTMLMediaElement)native28('event40',{name:'media'}).catch(()=>{})},true);
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||document.querySelector('dialog[open]'))return;
  if(e.ctrlKey&&e.shiftKey&&e.code==='Comma'){e.preventDefault();system40();return}
  if(e.key!=='F6')return;
  e.preventDefault();
  const stops=[$('search'),$('shelf').querySelector('.entryMain,button'),$('mainPlay'),$('position'),$('play'),$('raw')].filter(b=>b&&!b.disabled&&b.getClientRects().length);
  if(!stops.length)return;
  const idx=stops.indexOf(document.activeElement);
  stops[(idx+(e.shiftKey?-1:1)+stops.length)%stops.length].focus();
 },true);
 initPackages40();
}
