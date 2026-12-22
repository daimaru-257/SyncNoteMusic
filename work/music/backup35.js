let restoring35=false;
function versions35(next){
 return db33().then(db=>new Promise((resolve,reject)=>{
  const tx=db.transaction('versions',next?'readwrite':'readonly'),store=tx.objectStore('versions');
  let request;if(next){store.clear();for(const row of next)store.put(row)}else request=store.getAll();
  tx.oncomplete=()=>resolve(request?.result);tx.onabort=()=>reject(tx.error);
 }));
}
const bundleKeys35=()=>[...settingsKeys28,'listens','daily26','lastTrack','session28','queue32','plans34'];
function exportable35(k){return bundleKeys35().includes(k)||k.startsWith('tapDraft.v1.')}
async function capture35(){
 flushHistory();stash();saveSession28(true);
 const prefs=Object.fromEntries(Object.keys(localStorage).filter(exportable35).map(k=>[k,localStorage.getItem(k)]));
 return {version:35,prefs,versions:await versions35()};
}
function validate35(b){
 if(b?.version!==35||!b.prefs||!Array.isArray(b.versions))throw Error('지원하지 않는 백업입니다.');
 const lists=['packages40','plans34','playlists','likes','plugins31','profiles26','rules34','hidden31','albums31','marks34','smartRules.v1','customBands'];
 for(const [k,v] of Object.entries(b.prefs)){
  if(!exportable35(k)||typeof v!=='string')throw Error('백업의 설정 키가 올바르지 않습니다.');
  const value=JSON.parse(v);
  if(lists.includes(k)&&!Array.isArray(value))throw Error('목록 형식 오류 · '+k);
  if(k==='system40'&&!['ko','ja','en'].includes(value.lang))throw Error('Language');
  if(k==='packages40')for(const v of value)parsePackage40(JSON.stringify(v.spec));
  if(k==='labels35'&&Object.values(value).some(v=>!Array.isArray(v)||v.some(t=>typeof t!=='string')))throw Error('사용자 태그 형식 오류');
  if(k==='playlists'&&value.some(v=>!Array.isArray(v.ids)||typeof v.name!=='string'))throw Error('재생 목록 형식 오류');
  if(k==='plans34'&&value.some(v=>!Array.isArray(v.ids)||!Number.isFinite(v.at)))throw Error('예약 형식 오류');
 }
 for(const v of b.versions)if(typeof v.id!=='string'||typeof v.song!=='string'||!Array.isArray(v.rows)||v.rows.some(r=>typeof r.text!=='string'||!Number.isFinite(r.start)))throw Error('스튜디오 작업본 오류');
}
function replacePrefs35(prefs){
 for(const key of Object.keys(localStorage).filter(exportable35))localStorage.removeItem(key);
 for(const [key,value] of Object.entries(prefs))localStorage.setItem(key,value);
}
async function transfer35(restore){
 if(dirty||pendingLrc)return say35('먼저 가사를 저장한 뒤 진행하세요.');
 if(restore)audio.pause();
 say35('현재 보관함과 스튜디오 작업본을 읽고 있습니다…');
 const before=await capture35();validate35(before);
 const content=JSON.stringify(before);
 if(content.length>64000000)throw Error('설정 및 스튜디오 보관본이 64MB를 넘습니다.');
 if(!restore){
  say35('저장 위치를 고르면 파일을 복사합니다. 완료될 때까지 앱을 열어 두세요.');
  const ok=await native28('export35',{content,art:$('include35').checked});
  say35(ok?'ZIP 백업을 저장했습니다.':'취소했습니다.');return;
 }
 const staged=await native28('read35',{content});if(!staged)return say35('취소했습니다.');
 const after=JSON.parse(staged.data);validate35(after);
 if(!confirm(staged.count+'곡의 '+(staged.full?'음원 포함':'경로 기반')+' 백업으로 설정과 작업 보관본을 교체하고 앱을 다시 불러올까요?\n이전 상태를 보관한 위치\n'+staged.backup)){
  await native28('cancel35');return say35('설정을 유지했습니다. 이전 상태 백업 · '+staged.backup);
 }
 restoring35=true;
 try{
  replacePrefs35(after.prefs);await versions35(after.versions);
  if(!await native28('install35',{key:staged.key}))throw Error('백업을 적용할 수 없습니다.');
 }catch(e){
  try{replacePrefs35(before.prefs);await versions35(before.versions)}finally{restoring35=false}
  throw e;
 }
 location.reload();
}
function initBackup35(){
 on('export35',()=>task35(()=>transfer35(false)));
 on('import35',()=>task35(()=>transfer35(true)));
}
