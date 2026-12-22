const output26={pan:0,trim:0,mono:false,...getPref('sound26',{})};
const profiles26=getPref('profiles26',[]);
function outputActive(){return !!(output26.pan||output26.trim||output26.mono)}
function bypass26(){return mode==='edit'&&eqPref.bypass}
function makeOutput(ctx,node){
 // Explicit two-channel input upmixes mono recordings before splitting.
 const stereo=ctx.createGain();stereo.channelCount=2;stereo.channelCountMode='explicit';
 const split=ctx.createChannelSplitter(2),join=ctx.createChannelMerger(2);
 node.connect(stereo);stereo.connect(split);join.connect(ctx.destination);if(ctx instanceof AudioContext)ctx.output34=join;
 return Array.from({length:4},(_,i)=>{
  const level=ctx.createGain();level.gain.value=(i===0||i===3)?1:0;
  split.connect(level,i%2);level.connect(join,0,Math.floor(i/2));return level;
 });
}
function applyOutput(graph,pref,instant=false){
 const pan=pref.pan/100,volume=10**(pref.trim/20);
 const left=volume*(1-Math.max(0,pan)),right=volume*(1+Math.min(0,pan));
 const mix=pref.mono?[left/2,left/2,right/2,right/2]:[left,0,0,right];
 const t=graph.ctx.currentTime;
 graph.matrix.forEach((level,i)=>{
  const gain=level.gain;gain.cancelScheduledValues(t);
  if(instant)gain.value=mix[i];else gain.setTargetAtTime(mix[i],t,.012);
 });
}
function describeSound(){
 const p=output26.pan;
 show('balanceValue',p?(p<0?'왼쪽 ':'오른쪽 ')+Math.abs(p):'중앙');
 show('trimValue',output26.trim+' dB');
 show('audioNote',bypass26()?'싱크 편집 중에는 EQ와 출력 조절을 잠시 해제합니다.':'좌우 균형은 반대쪽 채널의 음량을 낮춥니다. 모노는 양쪽 소리를 섞습니다.');
}
function drawOutput(){
 $('pan26').value=output26.pan;$('trim26').value=output26.trim;$('mono26').checked=output26.mono;
 describeSound();
}
function drawProfiles(index=0){
 $('eqRecall').hidden=!profiles26.length;
 populate26($('myEQ'),profiles26.map((p,i)=>[String(i),p.name]),String(index));
 show('profileNote',profiles26.length?'저장한 EQ 설정 '+profiles26.length+'개':'프리셋에는 10개 음역의 조절값이 저장됩니다.');
}
function initAudioTools(){
 on('openAudioTools',()=>{
  drawOutput();drawProfiles();$('eqName').value='';$('audioTools').showModal();
 });
 on('eqStore',()=>{
  const name=$('eqName').value.trim();
  if(!name)return show('profileNote','저장할 이름을 입력하세요.');
  const old=profiles26.findIndex(p=>p.name===name);
  if(old>=0&&!confirm('같은 이름의 프리셋을 현재 값으로 바꿀까요?'))return;
  const index=old<0?profiles26.length:old;
  profiles26[index]={name,bands:toneProfiles[eqPref.profile].slice()};
  storePref('profiles26',profiles26);drawProfiles(index);$('eqName').value='';show('profileNote',name+' 저장 완료');
 });
 on('eqLoad',()=>{
  const p=profiles26[+$('myEQ').value];if(!p)return;
  toneProfiles['사용자 설정']=p.bands.slice();storePref('customBands',toneProfiles['사용자 설정']);
  eqPref.profile='사용자 설정';eqPref.enabled=true;syncEQ();show('profileNote',p.name+' 적용 중');
 });
 on('eqDrop',()=>{
  const i=+$('myEQ').value;if(!profiles26[i]||!confirm('선택한 EQ 프리셋을 삭제할까요?'))return;
  profiles26.splice(i,1);storePref('profiles26',profiles26);drawProfiles();
 });
 function changeOutput(){
  Object.assign(output26,{pan:+$('pan26').value,trim:+$('trim26').value,mono:$('mono26').checked});
  storePref('sound26',output26);describeSound();syncEQ(false);
 }
 for(const id of ['pan26','trim26','mono26'])$(id).oninput=changeOutput;
 on('audioDefault',()=>{
  $('pan26').value=$('trim26').value=0;$('mono26').checked=false;changeOutput();
 });
 if(outputActive())syncEQ(false);
}
let lastMediaAction='',lastMediaTime=-1000;
function mediaState26(){
 if(!('mediaSession' in navigator))return;
 try{
  navigator.mediaSession.playbackState=audio.paused?'paused':'playing';
  if(duration&&navigator.mediaSession.setPositionState)navigator.mediaSession.setPositionState({
   duration:audio.duration,playbackRate:audio.playbackRate,position:clamp(audio.currentTime,0,audio.duration)
  });
 }catch{}
}
function handleMedia(action,detail={}){
 if(stage31||$('lab30').open)return;
 if(!duration)return;
 const key=['pause','play','toggle'].includes(action)?'playpause':action;
 const now=performance.now();
 if(lastMediaAction===key&&now-lastMediaTime<110&&action!=='seekto')return;
 lastMediaAction=key;lastMediaTime=now;
 if(action==='pause'){audio.pause();return}
 if(beat||$('syncMaker').open||$('single').open||$('editor').open)return;
 if(action==='stop'){audio.pause();seek(0)}
 if(action==='toggle')toggle();
 if(action==='play'&&audio.paused)start();
 if(action==='nexttrack'||action==='previoustrack'){
  if(!canAdvance())return toast('싱크 편집이나 반복을 마친 후 곡을 넘기세요.');
  skip(action==='nexttrack'?1:-1);
 }
 if(action==='seekto'&&Number.isFinite(detail.seekTime))seek(detail.seekTime*1000);
 if(action==='seekforward'||action==='seekbackward')seek(msNow()+(action==='seekforward'?1:-1)*(detail.seekOffset||5)*1000);
 mediaState26();
}
function initMedia26(){
 if('mediaSession' in navigator)for(const a of ['nexttrack','previoustrack','play','pause','stop','seekto','seekforward','seekbackward']){
  try{navigator.mediaSession.setActionHandler(a,d=>handleMedia(a,d))}catch{}
 }
 const keys={MediaPlayPause:'toggle',MediaTrackNext:'nexttrack',MediaTrackPrevious:'previoustrack',MediaStop:'stop'};
 document.addEventListener('keydown',e=>{
  if(!Object.hasOwn(keys,e.key))return;
  e.preventDefault();if(!e.repeat)handleMedia(keys[e.key]);
 },true);
 bridge.addEventListener('message',e=>{
  if(e.data.type==='media26')handleMedia(e.data.action);
  if(e.data.type==='keys26'){
   $('hot26').checked=e.data.enabled;
   show('keysNote',e.data.failed?'다른 앱이 미디어 키를 사용 중입니다. 기본 미디어 연동을 유지합니다.':
    e.data.enabled?'재생·일시 정지, 이전 곡, 다음 곡, 정지 키를 이 앱에서 우선 사용합니다.':'기본 미디어 연동을 사용합니다. 켜면 실행 중 네 개의 미디어 키를 이 앱에 할당합니다.');
  }
 });
 $('hot26').onchange=()=>{storePref('globalKeys26',$('hot26').checked);send($('hot26').checked?'keys26:on':'keys26:off')};
 send(getPref('globalKeys26',false)?'keys26:on':'keys26:off');
 setInterval(()=>{if(!audio.paused)mediaState26()},1500);
}
