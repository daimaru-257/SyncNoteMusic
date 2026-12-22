// Prepare the next track once, then promote it without loading it again.
let warmSlot=null,tail=null,fadeHandle=0;
async function loadTrack(t){
 const demo=hasDemo(t);
 let data=null,file,name=t.lyric||'',warn='',generatedAudio;
 if(demo){
  generatedAudio=compose(t.demo);file=generatedAudio.audio;
  data=parseLyrics(demoLyrics(t.demo));name=t.title+'.lrc';
 }else file=await asFile('/music/'+t.id,t.filename);
 try{
  if(t.manual){data=await decodeLyrics(t.manual);name=t.manual.name}
  else if(t.lyric)data=await decodeLyrics(await asFile('/sub/'+t.id,t.lyric));
  else if(t.format==='mp3')data=await embeddedLyrics(file);
 }catch(e){warn=e.message}
 return {t,data,file,name,warn,generatedAudio};
}
function applyTrack(pack){
 clearRange();
 const {t,file,data,name,warn,generatedAudio}=pack;
 sampleTrack=null;playedInRun=0;runCounted=false;
 if(cue35&&cue35.id!==t.id)endCue35();
 nowTrack=t;isDemo=hasDemo(t);trackName=t.title;
 generated=generatedAudio;peaks=pack.peaks||generated?.peaks||null;
 replaceLyrics(data||parseLyrics(''),name||t.filename||'');
 if(!isDemo)storePref('lastTrack',t.id);
 if(warn)toast(warn);else if(data?.notes.length)toast('시간 표시를 확인할 가사가 있습니다.');
 highlight();
}
function canAdvance(){
 if(stage31||$('lab30').open)return false;
 return !$('online27').open&&!$('devices27').open&&mode!=='edit'&&abA===null&&!dirty&&loop<0&&!$('single').open&&!$('editor').open;
}
function nextSlot(){
 if(!deck.length||repeatMode===2)return -1;
 const j=step+1<deck.length?step+1:repeatMode===1?0:-1;
 return j<0||live(deck[j])?-1:j;
}
function releasePlayer(el,src){
 if(el){
  el.pause();releaseSource(el);el.input?.disconnect();el.envelope?.disconnect();
  const media=el.media||el;media.onended=media.onerror=media.onloadedmetadata=null;
  media.removeAttribute('src');media.load();
 }
 if(src)URL.revokeObjectURL(src);
}
function dropWarm(){
 cancelJoin();
 const s=warmSlot;warmSlot=null;
 if(s)releasePlayer(s.el,s.src);
}
async function prefetchTrack(t){
 dropWarm();const slot=warmSlot={t,rev:revision(t)};
 try{
  const pack=await loadTrack(t);
  if(slot!==warmSlot)return;
  const ready=await preparePack(pack,()=>slot===warmSlot);
  if(slot!==warmSlot){releasePlayer(ready.el,ready.src);return}
  Object.assign(slot,ready);applyLevel31(slot.el,t);
 }catch{slot.failed=true}
}
function finishFade(){
 if(!tail)return;
 clearInterval(fadeHandle);const was=tail;tail=null;
 if(was.automated)audio.resetFade();
 releasePlayer(was.el,was.src);audio.volume=+$('volume').value/100;
}
function fadeTick(){
 if(!tail)return;
 const v=+$('volume').value/100;
 const p=clamp(audio.currentTime/tail.seconds,0,1);
 if(!tail.automated){tail.el.muted=audio.muted;tail.el.volume=v*(1-p);audio.volume=v*p;}
 if(p>=1||tail.el.ended||audio.paused)finishFade();
}
function handover(index,seconds){
 const slot=warmSlot;if(!slot?.pack||slot.el.readyState<2||deck[index]!==slot.t)return false;
 warmSlot=null;++serial;flushHistory();
 step=index;installSlot(slot,0,seconds);
 if(slot.reserved&&!audio.paused)audio.onplay();
 else audio.play().catch(()=>{if(audio===slot.el){finishFade();updatePlay();toast('재생 버튼을 눌러 주세요.')}});
 if(seconds)fadeHandle=setInterval(fadeTick,24);
 return true;
}
function installSlot(slot,initial,seconds=0){
 const prior=audio,oldUrl=url;
 cancelAnimationFrame(frame);
 for(const key of ['play','pause','ended','seeked','timeupdate','loadedmetadata','error','volumechange','seeking'])prior['on'+key]=null;
 audio=slot.el;
 const media=audio.media||audio;media.id='audio';(prior.media||prior).replaceWith(media);
 url=slot.src;duration=Math.round(audio.duration*1000);virtualTime=0;
 audio.muted=prior.muted;audio.playbackRate=+$('speed').value;
 audio.volume=seconds&&!slot.reserved?0:+$('volume').value/100;
 if(initial)audio.currentTime=clamp(initial/1000,0,audio.duration);
 if(seconds)tail={el:prior,src:oldUrl,seconds,automated:!!slot.overlap};
 else releasePlayer(prior,oldUrl);
 wirePlayer();bindAudio();applyLevel31(audio,slot.t);
 media.onerror=()=>{if(audio===slot.el){finishFade();toast('음원을 재생할 수 없습니다.')}};
 wave.setAttribute('aria-valuemax',audio.duration);
 applyTrack(slot.pack);sizeWave();drawFocus();updatePlay();render(true);
 if(!isDemo&&!peaks)readPeaks(slot.pack.file);
}
function monitorNext(ended=false){
 if(cue35)return false;
 const j=nextSlot(),t=deck[j];
 if(warmSlot&&(warmSlot.t!==t||warmSlot.rev!==revision(warmSlot.t)||!canAdvance()||!config.warm))dropWarm();
 if(!config.warm||!canAdvance()||j<0||!duration||tail||(!ended&&(audio.paused||audio.seeking)))return false;
 const left=audio.duration-audio.currentTime;
 if(!warmSlot&&left<=config.fade+12&&!ended)prefetchTrack(t);
 const next=warmSlot?.el;
 if(!next||next.readyState<2||!Number.isFinite(next.duration)||!next.duration)return false;
 if(ended)return handover(j,0);
 const seconds=config.fade;
 if(seconds&&Math.min(next.duration,audio.duration)>seconds*2&&
    !(config.keepAlbum&&albumKey(t)===albumKey(nowTrack))){
   reserveJoin(warmSlot,seconds);
   if(left>0&&left<=seconds)return handover(j,warmSlot.overlap||left);
 }else reserveJoin(warmSlot);
 return false;
}
function bindAudio(){
 connectAudio(audio);
 const el=audio,play=el.onplay,pause=el.onpause,update=el.ontimeupdate;
 el.onplay=()=>{if(activeGraph?.ctx.state==='suspended')activeGraph.ctx.resume().catch(()=>{});play();updatePlay();wakeControls();sampleWhen=0;listeningTick();mediaState26()};
 el.onpause=()=>{listeningTick(true);if(!el.ended)cancelJoin();finishFade();pause();updatePlay();wakeControls();flushHistory();mediaState26();saveSession28(true)};
 const seeked=el.onseeked;
 el.onseeked=()=>{samplePos=el.currentTime;sampleWhen=performance.now();seeked();mediaState26();if(audio.paused)saveSession28(true)};
 el.onseeking=()=>{cancelJoin();sampleWhen=0;finishFade()};
 el.onvolumechange=()=>{syncJoinVolume();updateVolume();if(tail){tail.el.muted=el.muted;if(tail.automated)tail.el.volume=el.volume}};
 el.ontimeupdate=()=>{rangeTick();update();listeningTick();monitorNext()};
 el.onended=()=>{
   runCounted=false;playedInRun=0;
   if(beat){if(beat.repeat)beatReplay();else beatClock();return}
   if($('syncMaker').open){makerClock();return}
   if(abB!==null){seek(abA,true);start();return}
   if(loop>=0){startLoop(loop);return}
   if(cue35&&canAdvance()&&cueSkip35(1,true))return;
   if(!canAdvance()){toast('현재 곡의 검수를 위해 재생을 멈췄습니다.');render(true);return}
   if(!monitorNext(true))skip(1,true);
 };
}
setInterval(()=>{
 if(!audio.paused){
  if(audio instanceof PcmDeck&&document.hidden)audio.ontimeupdate();
  else monitorNext();
 }
},75);
