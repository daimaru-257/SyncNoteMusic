const sections27=['position','likes','lists','offsets'];
let share27={root:'',device:''},import27=null,pulling27=false,syncBusy27=false,stamp27=0;
function deviceMap27(tracks){
 const map=new Map();
 for(const t of tracks)if(t.portable)map.set(t.portable,map.has(t.portable)?null:t);
 return map;
}
function capture27(tracks=localSongs){
 const out={version:1,updated:Date.now()};
 const unique=deviceMap27(tracks);
 const byId=new Map(tracks.filter(t=>t.portable&&unique.get(t.portable)).map(t=>[t.id,t.portable]));
 const keys=ids=>[...new Set(ids.map(id=>byId.get(id)).filter(Boolean))];
 if(byId.has(nowTrack?.id))out.position={key:byId.get(nowTrack.id),ms:msNow(),queue:keys(deck.map(t=>t.id))};
 out.likes=keys([...likes]);
 out.lists=playlists.map(p=>({name:p.name,keys:keys(p.ids)})).filter(p=>p.keys.length);
 out.offsets=[];
 for(const t of tracks){
  const note=noteFor(t);
  if(byId.has(t.id)&&Number.isSafeInteger(note?.offset)&&!t.manual)out.offsets.push([t.portable,note.offset]);
 }
 return out;
}
function decodeTransfer27(raw,tracks=localSongs){
 const data=JSON.parse(raw),map=deviceMap27(tracks);
 const result={matched:0,missed:0,updated:data?.updated};
 const seen=new Set();
 function valid(test){if(!test)throw Error('연동 파일 형식이 올바르지 않거나 지원하지 않는 버전입니다.')}
 valid(data&&data.version===1&&Number.isSafeInteger(data.updated)&&data.updated>0);
 function resolve(key){
  valid(typeof key==='string'&&/^[A-Za-z0-9+/]{43}=$/.test(key));
  const t=map.get(key);
  if(!seen.has(key)){seen.add(key);if(t)result.matched++;else result.missed++}
  return t;
 }
 function match(keys){
  valid(Array.isArray(keys));
  return [...new Set(keys.map(resolve).filter(Boolean))];
 }
 if(Object.hasOwn(data,'position')){
  const p=data.position;
  valid(p&&Number.isSafeInteger(p.ms)&&p.ms>=0);
  const track=resolve(p.key),queue=match(p.queue);
  if(track){
   if(!queue.includes(track))queue.unshift(track);
   result.position={track,queue,ms:p.ms};
  }
 }
 if(Object.hasOwn(data,'likes'))result.likes=match(data.likes).map(t=>t.id);
 if(Object.hasOwn(data,'lists')){
  valid(Array.isArray(data.lists)&&data.lists.length<=3000);
  result.lists=data.lists.map(p=>{
   valid(p&&typeof p.name==='string'&&p.name.trim().length&&p.name.length<=50);
   return {name:p.name.trim(),ids:match(p.keys).map(t=>t.id)};
  }).filter(p=>p.ids.length);
 }
 if(Object.hasOwn(data,'offsets')){
  valid(Array.isArray(data.offsets));result.offsets=[];
  for(const row of data.offsets){
   valid(Array.isArray(row)&&row.length===2&&Number.isSafeInteger(row[1])&&Math.abs(row[1])<=9999999);
   const t=resolve(row[0]);if(t&&!t.manual)result.offsets.push([t,row[1]]);
  }
 }
 valid(sections27.some(k=>Object.hasOwn(data,k)));
 return result;
}
function mergeLists27(current,received){
 const signatures=new Set(current.map(p=>JSON.stringify([p.name,p.ids])));
 const names=new Set(current.map(p=>p.name));
 const added=[];
 for(const p of received){
  let name=p.name,n=1;
  while(names.has(name)&&!signatures.has(JSON.stringify([name,p.ids]))){
   const extra=' ('+(++n)+')';name=p.name.slice(0,50-extra.length)+extra;
  }
  if(names.has(name))continue;
  added.push({name,ids:p.ids.slice()});names.add(name);signatures.add(JSON.stringify([name,p.ids]));
 }
 return added;
}
function selected27(k){const b=$(k+'27');return !b.disabled&&b.checked}
function selection27(data){
 const part={version:1,updated:data.updated};
 for(const k of sections27)if(selected27(k)&&data[k])part[k]=data[k];
 return part;
}
function paintParts27(){
 const data=pulling27?import27:capture27();
 for(const key of sections27){
  const b=$(key+'27'),value=data?.[key];
  b.disabled=key==='position'?!value:!value?.length;
  const text=key==='position'?value?(pulling27?value.track.title:nowTrack.title)+' · '+shortTime(value.ms):'연결할 곡 없음':
    (value?.length||0)+(key==='lists'?'개':'곡');
  b.nextElementSibling.textContent=text;b.nextElementSibling.title=text;
 }
 $('overwrite27').disabled=!selected27('offsets');
 $('transfer27').disabled=syncBusy27||!sections27.some(selected27);
 $('automatic27').disabled=syncBusy27||!sections27.some(selected27);
}
function showFolder27(){
 show('folder27',share27.root||'연결된 폴더가 없습니다.');
 $('folder27').title=share27.root;
 show('localCode27','이 PC · '+share27.device.slice(0,8).toUpperCase());
 $('exchange27').hidden=$('unlink27').hidden=!share27.root;
}
function busy27(value){
 syncBusy27=value;
 for(const id of ['pick27','unlink27','pushTab27','pullTab27','refresh27','peers27','transfer27','automatic27'])$(id).disabled=value;
 if(!value&&$('devices27').open&&share27.root)paintParts27();
}
async function runShare27(fn){
 if(syncBusy27)return;
 busy27(true);show('syncStatus27','처리 중…');
 try{await fn()}catch(err){
  if($('automatic27').checked&&!$('devices27').open)toast('자동 보내기를 멈췄습니다. 기기 연동 폴더를 확인하세요.');
  $('automatic27').checked=false;
  show('syncStatus27',err.message||'연동을 완료하지 못했습니다.');
 }finally{busy27(false)}
}
function mode27(read){
 pulling27=read;import27=null;$('overwrite27').checked=false;
 $('pushTab27').setAttribute('aria-pressed',!read);$('pullTab27').setAttribute('aria-pressed',read);
 $('pullTop27').hidden=$('inOptions27').hidden=!read;$('outOptions27').hidden=read;
 show('transfer27',read?'선택 항목 가져오기':'선택 항목 보내기');
 show('syncStatus27','');show('matched27','');paintParts27();
}
async function loadPeer27(){
 import27=null;show('matched27','');paintParts27();
 const device=$('peers27').value;
 if(!device){show('syncStatus27','다른 PC에서 먼저 이 폴더로 보내 주세요.');return}
 const raw=await linkCall('read',{device});
 try{import27=decodeTransfer27(raw)}catch{throw Error('연동 파일을 확인하세요. 내용이 손상되었거나 다른 버전의 파일입니다.')}
 show('matched27','일치 '+import27.matched+'곡 · 건너뜀 '+import27.missed+'곡');
 show('syncStatus27','보낸 시각 · '+new Date(import27.updated).toLocaleString('ko-KR'));
}
async function peerList27(){
 const current=$('peers27').value;
 const devices=await linkCall('list');
 const rows=devices.sort((a,b)=>b.time-a.time).map(d=>[d.device,'PC '+d.device.slice(0,8).toUpperCase()+' · '+new Date(d.time).toLocaleString('ko-KR')]);
 populate26($('peers27'),rows.length?rows:[['','공유된 기기 없음']],current);
 await loadPeer27();
}

async function publish27(){
 if(!share27.root||pulling27||showDemo||!localSongs.length||scanning||!localSongs.some(live))throw Error('개인 음악 보관함에서 보내기를 실행하세요.');
 const out=selection27(capture27());
 if(!sections27.some(k=>k==='position'?out[k]:out[k]?.length))throw Error('보낼 항목을 선택하세요.');
 await linkCall('write',{payload:JSON.stringify(out)});
 stamp27=Date.now();
 show('syncStatus27','보내기 완료 · '+new Date().toLocaleTimeString('ko-KR'));
}
async function accept27(){
 const data=import27;
 if(!data||scanning||showDemo)throw Error('먼저 개인 음악 보관함을 열고 다시 불러오세요.');
 if(dirty||beat||$('syncMaker').open||pendingLrc)throw Error('편집 중인 가사를 먼저 저장하세요.');
 const selected=sections27.filter(selected27);
 if(!selected.length)return;
 const replace=$('overwrite27').checked;
 const messages=[];
 if(selected.includes('position')){
  const {track,queue,ms}=data.position;
  if(!localSongs.includes(track)||!await choose(track,false,ms))throw Error('곡을 열지 못했습니다. 보관함을 확인하세요.');
  shuffle=false;drawOrder();changeQueue(queue,track);
  if(ms>=duration)seek(0);
  messages.push('재생 위치와 대기열');
 }
 if(selected.includes('likes')){
  const before=likes.size;for(const id of data.likes)likes.add(id);
  storePref('likes',[...likes]);messages.push('좋아요 +'+(likes.size-before));
 }
 if(selected.includes('lists')){
  const added=mergeLists27(playlists,data.lists);
  playlists.push(...added);storePref('playlists',playlists);
  messages.push('목록 +'+added.length);
 }
 if(selected.includes('offsets')){
  let changed=0,skipped=0;
  for(const [track,value] of data.offsets){
   const old=noteFor(track);
   if(old?.offset===value)continue;
   if(!replace&&Number.isFinite(old?.offset)){skipped++;continue}
   annotations[track.id]={...old,rev:revision(track),offset:value,reviewed:false};
   if(live(track)){delta=value;checkTimes();render(true)}changed++;
  }
  stash();messages.push('보정 '+changed+'곡'+(skipped?' · 기존 유지 '+skipped+'곡':''));
 }
 hearts();fill();updatePlay();
 show('syncStatus27','가져오기 완료 · '+messages.join(' / '));
}
function initDevices27(){
 on('devicesOpen',()=>{
  if(syncBusy27)return toast('연동 작업을 마친 후 다시 열어 주세요.');
  finishFade();dropWarm();$('devices27').showModal();
  runShare27(async()=>{
   share27=await linkCall('info');showFolder27();mode27(false);
   if(showDemo)show('syncStatus27','음원을 등록하고 개인 보관함을 열면 기기 간에 공유할 수 있습니다.');
  });
 });
 on('pick27',()=>runShare27(async()=>{
  $('automatic27').checked=false;
  share27=await linkCall('pick');showFolder27();mode27(false);
 }));
 on('unlink27',()=>runShare27(async()=>{
  $('automatic27').checked=false;
  share27=await linkCall('unlink');showFolder27();mode27(false);
  show('syncStatus27','연결을 해제했습니다. 공유 폴더에 이미 보낸 파일은 남아 있습니다.');
 }));
 on('pushTab27',()=>mode27(false));
 on('pullTab27',()=>{
  $('automatic27').checked=false;mode27(true);runShare27(peerList27);
 });
 on('refresh27',()=>runShare27(peerList27));
 $('peers27').onchange=()=>runShare27(loadPeer27);
 $('categories27').onchange=()=>{$('automatic27').checked=false;paintParts27()};
 on('transfer27',()=>runShare27(pulling27?accept27:publish27));
 $('automatic27').onchange=()=>{
  if($('automatic27').checked)runShare27(publish27);
  else show('syncStatus27','자동 보내기를 껐습니다.');
 };
 setInterval(autoPublish27,1000);
}
function autoPublish27(){
  if(!$('automatic27').checked||!share27.root||pulling27||syncBusy27||showDemo||audio.paused||
    scanning||mode==='edit'||listen27||dirty||Date.now()-stamp27<30000)return;
  return runShare27(publish27);
}
