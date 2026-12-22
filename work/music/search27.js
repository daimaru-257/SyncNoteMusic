let token27=0;
const bridgeCalls27=new Map();
function linkCall(op,params={}){
 const token=++token27;
 return new Promise((resolve,reject)=>{
  bridgeCalls27.set(token,{resolve,reject});
  try{send('link27:'+JSON.stringify({...params,token,op}))}
  catch(err){bridgeCalls27.delete(token);reject(err)}
 });
}
bridge.addEventListener('message',e=>{
 const m=e.data;if(m?.type!=='link27')return;
 const call=bridgeCalls27.get(m.token);if(!call)return;
 bridgeCalls27.delete(m.token);
 if(m.error)call.reject(Error(m.error));else call.resolve(m.result);
});
let searchSeq27=0,foundRows27=[],choice27=null,searchTrack27,listen27=null,highlight27=-2;
function openSearch27(){
 if(!nowTrack||!duration||beat||$('syncMaker').open)return toast('먼저 음악을 열어 주세요.');
 dropWarm();finishFade();
 searchTrack27=nowTrack;
 $('title27').value=nowTrack.title.slice(0,180);
 $('artist27').value=nowTrack.artist==='알 수 없는 아티스트'?'':nowTrack.artist.slice(0,180);
 $('timed27').checked=false;foundRows27=[];drawMatches27();show('found27','제목과 아티스트를 확인해 주세요.');
 $('online27').showModal();$('title27').select();
}
function cancelQuery27(){
 ++searchSeq27;
 if($('go27').disabled)send('link27:{"op":"cancel"}');
 $('go27').disabled=false;
}
function stopTry27(){
 if(!listen27)return;
 const original=listen27;listen27=null;clearInterval(original.timer);
 show('try27','맞춰 듣기');
 if(nowTrack===searchTrack27){
  audio.pause();seek(original.ms);if(!original.paused)start();
 }
}
function paintPreview27(){
 const data=choice27?.data;
 if(!listen27||!data)return;
 const line=activeIndex(data.rows,msNow()-data.adjust);
 if(line!==highlight27){
  const box=$('verse27'),row=box.children[line];
  box.querySelector('.previewActive')?.classList.remove('previewActive');
  if(row){row.classList.add('previewActive');box.scrollTop=Math.max(0,row.offsetTop-box.offsetTop-box.clientHeight*.36)}
  highlight27=line;
 }
 if(audio.paused)stopTry27();
}
function pickResult27(result){
 stopTry27();choice27=result;
 $('previewPane27').hidden=!result;
 for(const b of all('#choices27 button'))b.setAttribute('aria-pressed',String(result?.id)===b.dataset.result);
 show('findNote27','선택한 가사는 미리 볼 수 있습니다. LRC 저장 전에는 파일이 바뀌지 않습니다.');
 if(!result)return;
 show('previewTitle27',result.trackName);
 show('previewType27','LRCLIB #'+result.id);
 const data=result.data;
 $('try27').hidden=!data;$('apply27').disabled=!data&&!result.plainLyrics;
 show('apply27',data?'싱크 가사 적용':result.plainLyrics?'시간 찍기로 열기':'가사 없음');
 const box=$('verse27');box.replaceChildren();box.scrollTop=0;
 if(data){
  box.replaceChildren(...data.rows.map(r=>{
   const line=make('span','previewLine','');
   line.append(make('time','',shortTime(r.start+data.adjust)),make('span','',plain(r.text)||'♪'));return line;
  }));
 }else box.textContent=result.plainLyrics||'가사가 없는 연주곡입니다.';
}
function drawMatches27(){
 const rows=foundRows27.filter(r=>!$('timed27').checked||r.data);
 show('found27',rows.length?'검색 결과 '+rows.length+'건':'일치하는 가사가 없습니다.');
 $('choices27').replaceChildren(...rows.map(r=>{
  const b=elementButton('hit27','',()=>pickResult27(r));b.dataset.result=r.id;
  const col=make('div','','');col.append(make('strong','',r.trackName),make('small','',[r.artistName,r.albumName].filter(Boolean).join(' · ')));
  const diff=r.duration?Math.round(r.duration-duration/1000):0;
  const length=r.duration?shortTime(r.duration*1000)+(diff?' ('+(diff>0?'+':'')+diff+'초)':''):'길이 미상';
  b.append(col,make('small','',length),make('span',r.data?'isTimed':'',r.data?'싱크':r.plainLyrics?'일반':'연주곡'));
  return b;
 }));
 pickResult27(rows[0]||null);
}
async function searchLyrics27(){
 const title=$('title27').value.trim(),artist=$('artist27').value.trim();
 if(!title||$('go27').disabled)return;
 const seq=++searchSeq27;
 foundRows27=[];drawMatches27();$('go27').disabled=true;show('found27','LRCLIB에서 찾는 중…');
 try{
  const results=await linkCall('search',{title,artist});
  if(seq!==searchSeq27||!$('online27').open||searchTrack27!==nowTrack)return;
  for(const hit of results){
   let data=null;
   if(hit.syncedLyrics&&hit.syncedLyrics.split('[').length<=3001){
    try{const parsed=parseLyrics(hit.syncedLyrics);if(parsed.rows.length&&parsed.rows.length<=3000)data=parsed}catch{}
   }
   if(data||hit.plainLyrics||hit.instrumental)foundRows27.push({...hit,data});
  }
  const difference=r=>r.duration?Math.abs(r.duration*1000-duration):Infinity;
  foundRows27.sort((a,b)=>Number(!!b.data)-Number(!!a.data)||Number(!!b.plainLyrics)-Number(!!a.plainLyrics)||difference(a)-difference(b));
  drawMatches27();
 }catch(e){if(seq===searchSeq27)show('found27',e.message)}
 finally{if(seq===searchSeq27)$('go27').disabled=false}
}
function applyOnline27(){
 const hit=choice27;if(!hit)return;
 if(searchTrack27!==nowTrack)return show('findNote27','곡이 바뀌었습니다. 다시 검색하세요.');
 if(!confirmReplace())return;
 stopTry27();$('online27').close();if($('prefs').open)$('prefs').close();
 if(!hit.data){if(hit.plainLyrics)openMaker(hit.plainLyrics);return}
 switchTo('edit');
 replaceLyrics(hit.data,'LRCLIB #'+hit.id+'.lrc');
 delta=0;dirty=true;checkTimes();drawList();render(true);
 toast('검색한 가사를 적용했습니다. 확인 후 LRC 저장을 눌러 주세요.');
}
function initLinks27(){
 for(const k of ['findFromPrefs','onlineMini','searchEditor27'])on(k,openSearch27);
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey&&!e.shiftKey&&e.code==='KeyL'&&!e.repeat&&!document.querySelector('dialog[open]')){e.preventDefault();openSearch27()}
 },true);
 $('searchForm27').onsubmit=e=>{e.preventDefault();searchLyrics27()};
 $('searchForm27').oninput=()=>{
  cancelQuery27();foundRows27=[];drawMatches27();show('found27','검색어를 변경했습니다.');
 };
 $('timed27').onchange=drawMatches27;
 on('try27',()=>{
  if(listen27)return stopTry27();
  if(!choice27?.data||searchTrack27!==nowTrack)return;
  const data=choice27.data,first=data.rows.find(r=>plain(r.text).trim())||data.rows[0];
  listen27={ms:msNow(),paused:audio.paused,timer:setInterval(paintPreview27,70)};
  highlight27=-2;seek(Math.max(0,first.start+data.adjust-1000));start();show('try27','미리 듣기 종료');
 });
 on('apply27',applyOnline27);
 $('online27').addEventListener('close',()=>{
  cancelQuery27();stopTry27();foundRows27=[];choice27=null;$('verse27').replaceChildren();$('choices27').replaceChildren();
 });
 initDevices27();
}
