const default31={accent:'#89efd4',bg:'#233755',shade:38,font:'맑은 고딕',size:100};
let style31=getPref('style31',null),photo31='',tabIndex31=-1,chosen31=[],exam31=0;
const hidden31=new Set(getPref('hidden31',[])),albums31=getPref('albums31',[]),plugins31=getPref('plugins31',[]);
const status31=s=>show('status31',s);
function listRow31(parent,name,actions=[]){
 const row=make('div','item31','');row.append(make('span','',name));
 for(const [title,click] of actions)row.append(elementButton('',title,click));
 parent?.append(row);return row;
}
function closeSuite31(){
 if(stage31?.splitting){stage31.cancel=true;return status31('분리를 중단한 뒤 다시 닫아 주세요.')}
 for(const id of ['pick31Rows','chosen31Rows'])if($(id)){releaseView32($(id));$(id).replaceChildren()}
 leaveStage31();tabIndex31=-1;$('suite31').classList.remove('large31');show('large31','크게 보기');$('suite31').close();
}
async function tab31(i){
 if(stage31?.splitting)return status31('반주 분리를 먼저 중단하세요.');
 if(tabIndex31===i)return;
 leaveStage31();tabIndex31=i;
 all('#tabs31 button').forEach((b,k)=>b.classList.toggle('selected31',i===k));
 all('#suite31 .pane31').forEach((p,k)=>p.hidden=k!==i);
 status31(['','사진은 이 PC에만 저장됩니다. 가사 화면과 사운드 스테이지에서 배경을 확인하세요.','왼쪽에서 곡을 추가한 뒤 오른쪽에서 순서를 바꾸세요. 원본 앨범 태그는 그대로 유지됩니다.','파일이 일치하는 곡과 제목이 비슷한 곡을 나눠 표시합니다. 숨기기는 보관함 목록에만 적용됩니다.','최근 30일간 기록한 날짜별 청취 시간과 재생 횟수를 표시합니다.','JSON 플러그인은 곡 필터와 테마를 추가합니다. 실행 코드와 외부 연결을 허용하지 않습니다.'][i]);
 if(i===0)return openStage31();
 if(i===1)styleForm31(style31||default31);
 if(i===2)albumsMenu31();
 if(i===3)showHidden31();
 if(i===4)history31();
 if(i===5)pluginsMenu31();
}
async function openSuite31(i=0){
 if(document.querySelector('dialog[open]'))return;
 $('suite31').showModal();return tab31(i);
}
function styleVars31(el,values){
 const vars={bg:values.bg,accent:values.accent,font:values.font,scale:values.size/100,veil:'rgba(4,6,15,'+values.shade/100+')',photo:values.photo?'url("'+values.photo+'")':'none'};
 for(const [key,v] of Object.entries(vars))el.style.setProperty('--'+key+'31',v);
}
function applyStyle31(value){
 style31=value;
 document.body.classList.toggle('custom31',!!value);
 $('stageFace31').classList.toggle('custom31',!!value);
 if(value)styleVars31(document.body,value);
 $('suite31').style.setProperty('--pop31',value?.accent||default31.accent);
}
function styleForm31(value){
 photo31=value.photo||'';
 for(const k of Object.keys(default31))$(k+'31').value=value[k];
 preview31();
}
function preview31(){
 const value={photo:photo31};
 for(const k of Object.keys(default31))value[k]=typeof default31[k]==='number'?+$(k+'31').value:$(k+'31').value;
 styleVars31(document.querySelector('.stylePreview31'),value);return value;
}
function saveStyle31(v){
 try{localStorage.setItem('style31',JSON.stringify(v));applyStyle31(v);status31(v?'테마를 적용했습니다.':'기본 테마를 복원했습니다.')}
 catch{status31('저장 공간이 부족합니다. 더 작은 사진을 선택해 주세요.')}
}
async function photoInput31(file){
 if(!file)return;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12000000)throw Error('12MB 이하의 PNG, JPEG 또는 WebP를 선택하세요.');
 const image=await createImageBitmap(file),c=document.createElement('canvas');
 const scale=Math.min(1,1600/Math.max(image.width,image.height));
 c.width=Math.round(image.width*scale);c.height=Math.round(image.height*scale);
 c.getContext('2d').drawImage(image,0,0,c.width,c.height);image.close();
 photo31=c.toDataURL('image/jpeg',.78);preview31();
}
async function listen31(items){
 if(!items.length)return status31('재생할 수 있는 곡이 없습니다.');
 const first=items[0];
 closeSuite31();
 if(live(first)){seek(0);start()}else if(!await choose(first))return;
 if(shuffle)$('shuffle').click();
 changeQueue(items,first);
}
const filterTrack31=(t,q)=>matches32(t,terms32(q));
function albumsMenu31(index=-1){
 const el=$('album31');el.replaceChildren(new Option('새 가상 앨범','-1'));
 albums31.forEach((a,i)=>el.add(new Option(a.name+' · '+a.ids.length+'곡',i)));
 el.value=String(index);const album=albums31[index];
 chosen31=album?.ids.slice()||[];$('name31').value=album?.name||'';$('filter31').value='';
 $('deleteAlbum31').disabled=!album;
 albumRows31();
}
function albumRows31(){
 const pick=$('pick31'),chosen=$('chosen31'),query=$('filter31').value;
 const selected=new Set(chosen31),terms=terms32(query);
 const choices=songs.filter(t=>!selected.has(t.id)&&!hidden31.has(t.id)&&matches32(t,terms));
 function showRows(box,title,items,build){
  let list=box.querySelector('.albumList32');
  if(!list){
   list=make('div','albumList32','');list.id=box.id+'Rows';
   box.replaceChildren(make('h3','',''),list);
  }
  box.firstChild.textContent=title+' · '+items.length+'곡';
  rowsView32(list,items,build);
 }
 showRows(pick,'보관함',choices,t=>listRow31(null,label(t),[['추가',()=>{chosen31.push(t.id);albumRows31()}]]));
 showRows(chosen,$('name31').value||'새 앨범',chosen31,(id,i)=>{
  const t=findById(id);
  const move=by=>{const j=i+by;if(j<0||j>=chosen31.length)return;[chosen31[i],chosen31[j]]=[chosen31[j],chosen31[i]];albumRows31()};
  const row=listRow31(null,(i+1)+'. '+(t?label(t):'연결되지 않은 곡'),[['↑',()=>move(-1)],['↓',()=>move(1)],['제외',()=>{chosen31.splice(i,1);albumRows31()}]]);
  row.children[1].disabled=i===0;row.children[2].disabled=i===chosen31.length-1;return row;
 });
}
function saveAlbum31(){
 const name=$('name31').value.trim();if(!name||!chosen31.length)return status31('앨범 이름과 한 곡 이상을 선택하세요.');
 let i=+$('album31').value;if(i<0)i=albums31.length;
 albums31[i]={name,ids:chosen31.slice()};storePref('albums31',albums31);albumsMenu31(i);status31('가상 앨범을 저장했습니다.');
}
function duplicateGroups31(items,hashes){
 const exact=new Map(),near=new Map();
 const norm=s=>(s||'').normalize('NFKC').toLowerCase().replace(/\s*\((?:복사본|\d+|copy|remaster(?:ed)?(?: \d+)?)\)\s*$/i,'').replace(/[\s\p{P}]+/gu,'');
 const add=(m,key,t)=>{if(!m.has(key))m.set(key,[]);m.get(key).push(t)};
 for(const t of items){
  if(hashes[t.id])add(exact,hashes[t.id],t);
  if(norm(t.title))add(near,norm(t.artist)+'\n'+norm(t.title),t);
 }
 return [...Array.from(exact.values()).filter(g=>g.length>1).map(items=>({items,kind:'파일 내용 일치'})),
 ...Array.from(near.values()).filter(g=>g.length>1&&new Set(g.map(t=>hashes[t.id]||t.id)).size>1).map(items=>({items,kind:'제목 · 아티스트 유사'}))];
}
function dupItem31(t){
 const row=listRow31($('duplicates31'),label(t)+'\n'+(t.folder||'')+'\\'+(t.filename||t.title)+'  ·  '+((t.size||0)/1048576).toFixed(1)+' MB',
 [['듣기',()=>listen31([t])],[hidden31.has(t.id)?'복원':'숨기기',()=>{
  if(hidden31.has(t.id))hidden31.delete(t.id);else hidden31.add(t.id);
  row.lastChild.textContent=hidden31.has(t.id)?'복원':'숨기기';storePref('hidden31',[...hidden31]);fill();
 }]]);
}
function showHidden31(){
 const group=showDemo?[]:localSongs.filter(t=>hidden31.has(t.id));$('duplicates31').replaceChildren();
 show('count31','숨긴 곡 '+group.length+'개');group.forEach(dupItem31);
}
async function scan31(){
 if(!localSongs.length)return status31('개인 보관함에 먼저 음원을 등록하세요.');
 if(showDemo)return status31('설정에서 내 보관함으로 전환한 뒤 검사하세요.');
 const btn=$('scan31');btn.disabled=true;show('count31','같은 크기의 파일을 비교하는 중…');
 try{
  const {hashes,failed}=await native28('duplicates31');
  const groups=duplicateGroups31(localSongs,hashes),box=$('duplicates31');box.replaceChildren();
  show('count31',groups.length+'개 그룹 · 읽기 실패 '+failed+'곡');
  for(const group of groups){box.append(make('h3','',group.kind));group.items.forEach(dupItem31)}
  if(!groups.length)box.append(make('p','','중복 후보가 없습니다.'));
 }catch(e){status31(e.message)}finally{btn.disabled=false}
}
function history31(){
 const box=$('history31'),day=$('day31').value,q=$('historyQuery31').value;
 box.replaceChildren();let hits=0;
 for(const date of Object.keys(daily26).sort().reverse()){
  if(day&&date!==day)continue;
  const items=songs.filter(t=>daily26[date][t.id]?.[0]>0&&filterTrack31(t,q));
  if(!items.length)continue;
  box.append(make('h3','',date+' · '+items.length+'곡'));
  for(const t of items){
   const [ms,count]=daily26[date][t.id];
   listRow31(box,label(t)+' · '+spanTime(ms)+' · '+count+'회',[['재생',()=>listen31([t])]]);hits++;
  }
 }
 $('forget31').disabled=!day||!hits;
 if(!hits)box.append(make('p','','이 조건에 맞는 재생 기록이 없습니다.'));
}
function forget31(){
 const day=$('day31').value;
 if(!day||!daily26[day]||!confirm(day+'의 현재 보관함 기록을 삭제할까요? 검색 결과 외의 곡도 포함합니다. 누적 통계는 유지됩니다.'))return;
 for(const t of songs)delete daily26[day][t.id];
 storePref('daily26',daily26);history31();
}
// Versioned declarative extensions. Never evaluate scripts or accept external resources.
function validatePlugin31(src){
 if(src.length>32768)throw Error('32KB 이내의 플러그인만 설치할 수 있습니다.');
 const p=JSON.parse(src);
 if(!p||p.api!==1||typeof p.name!=='string'||!p.name.trim()||p.name.length>60)throw Error('api 1과 플러그인 이름이 필요합니다.');
 const clean={api:1,name:p.name.trim(),type:p.type};
 if(p.type==='collection'){
  if(!Array.isArray(p.rules)||!p.rules.length||p.rules.length>16)throw Error('필터 조건을 1~16개 지정하세요.');
  clean.rules=p.rules.map(r=>{
   if(!r||!['artist','genre','title','album','format','folderName','lyric'].includes(r.field)||typeof r.contains!=='string'||r.contains.length>100)throw Error('지원하지 않는 곡 필터입니다.');
   return {field:r.field,contains:r.contains};
  });
 }else if(p.type==='theme'){
  if(![p.bg,p.accent].every(v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)))throw Error('배경과 강조색은 #RRGGBB 형식이어야 합니다.');
  clean.bg=p.bg;clean.accent=p.accent;
 }else throw Error('지원하는 확장 형식은 collection과 theme입니다.');
 for(const k of Object.keys(p))if(!Object.hasOwn(clean,k))throw Error('알 수 없는 옵션입니다. '+k);
 return clean;
}
function pluginTracks31(p){
 return songs.filter(t=>!hidden31.has(t.id)&&p.rules.every(r=>String(r.field==='lyric'?statusOf(t):t[r.field]||'').toLowerCase().includes(r.contains.toLowerCase())));
}
function pluginsMenu31(){
 const list=$('plugins31');list.replaceChildren();
 plugins31.forEach((p,i)=>{
  const tracks=p.type==='collection'?pluginTracks31(p):null;
  const actions=[[tracks?'목록 열기':'테마 적용',()=>{
   if(!tracks){saveStyle31({...default31,accent:p.accent,bg:p.bg});return}
   list.replaceChildren();listRow31(list,p.name+' · '+tracks.length+'곡',[['목록으로',pluginsMenu31],['전체 재생',()=>listen31(tracks)]]);
   tracks.forEach(t=>listRow31(list,label(t),[['재생',()=>listen31([t])]]));
  }],['정의',()=>{$('code31').value=JSON.stringify(p,null,2)}],['삭제',()=>{
   if(confirm('이 플러그인을 제거할까요?')){plugins31.splice(i,1);storePref('plugins31',plugins31);pluginsMenu31()}
  }]];
  listRow31(list,p.name+(tracks?' · '+tracks.length+'곡':''),actions);
 });
 if(!plugins31.length)list.append(make('p','','설치한 플러그인이 없습니다. 예제를 열어 수정하거나 로컬 JSON 파일을 선택하세요.'));
}
function addPlugin31(){
 try{
  const p=validatePlugin31($('code31').value);
  const i=plugins31.findIndex(v=>v.name===p.name);
  if(i>=0&&!confirm('같은 이름의 플러그인을 교체할까요?'))return;
  plugins31[i<0?plugins31.length:i]=p;storePref('plugins31',plugins31);pluginsMenu31();status31(p.name+' 설치 완료');
 }catch(e){status31(e.message)}
}
function example31(){
 $('code31').value=JSON.stringify(exam31++%2?{api:1,name:'달빛',type:'theme',accent:'#90e6f8',bg:'#252355'}:{api:1,name:'WAV 모아 듣기',type:'collection',rules:[{field:'format',contains:'wav'}]},null,2);
}
function init31(){
 applyStyle31(style31);initSound31();example31();
 on('open31',()=>openSuite31());on('prefs31',()=>{$('prefs').close();openSuite31()});
 on('close31',closeSuite31);
 $('suite31').oncancel=e=>{e.preventDefault();if($('suite31').classList.contains('large31'))$('large31').click();else closeSuite31()};
 all('#tabs31 button').forEach((b,i)=>b.onclick=()=>tab31(i));
 document.addEventListener('keydown',e=>{
  if(e.code==='KeyU'&&e.ctrlKey&&!e.repeat&&!document.querySelector('dialog[open]')){e.preventDefault();openSuite31()}
  if(stage31&&e.code==='Space'&&!e.repeat&&!e.target.matches('button,input,select,textarea')){e.preventDefault();play31()}
 });
 for(const key of Object.keys(default31))$(key+'31').oninput=preview31;
 on('photo31',()=>$('img31').click());on('clearPhoto31',()=>{photo31='';preview31()});
 $('img31').onchange=async e=>{try{await photoInput31(e.target.files[0])}catch(err){status31(err.message)}e.target.value=''};
 on('saveStyle31',()=>saveStyle31(preview31()));on('default31',()=>{styleForm31(default31);saveStyle31(null)});
 $('album31').onchange=e=>albumsMenu31(+e.target.value);
 $('filter31').oninput=()=>{if($('pick31Rows'))$('pick31Rows').scrollTop=0;albumRows31()};
 on('saveAlbum31',saveAlbum31);on('playAlbum31',()=>listen31(chosen31.map(findById).filter(Boolean)));
 on('deleteAlbum31',()=>{const i=+$('album31').value;if(i>=0&&confirm('가상 앨범을 지울까요? 원본 음악 파일은 유지됩니다.')){albums31.splice(i,1);storePref('albums31',albums31);albumsMenu31()}});
 on('scan31',scan31);on('recover31',showHidden31);
 $('day31').onchange=$('historyQuery31').oninput=history31;
 on('today31',()=>{$('day31').value=localDay();history31()});
 on('month31',()=>{$('day31').value='';history31()});on('forget31',forget31);
 on('install31',()=>$('json31').click());on('example31',example31);on('add31',addPlugin31);
 $('json31').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
   if(file.size>32768)throw Error('32KB 이하의 JSON을 선택하세요.');
   $('code31').value=await file.text();validatePlugin31($('code31').value);
   status31('정의가 유효합니다. 확인 후 설치하세요.');
  }catch(err){status31(err.message)}
  e.target.value='';
 };
}
