// A single output clock for both sides of the join. Round once to output frames.
function scheduleAudio(ctx,buffer,destination,start,offset=0){
 const hz=ctx.sampleRate,first=Math.round(start*hz);
 const from=clamp(Math.round(offset*hz),0,buffer.length);
 const node=ctx.createBufferSource();
 node.buffer=buffer;node.connect(destination);
 node.start(first/hz,from/hz);
 return {node,when:first/hz,offset:from/hz,endAt:(first+buffer.length-from)/hz};
}
class PcmDeck{
 constructor(media,buffer){
  this.media=media;this.buffer=buffer;this.ctx=activeGraph.ctx;
  this.output=this.ctx.createGain();this.level31=this.ctx.createGain();this.output.connect(this.level31);this.level31.connect(activeGraph.inGain);
  this.envelope=this.ctx.createGain();this.envelope.connect(this.output);
  sources.set(this,this.output);
  this.readyState=4;this.pos=0;this.paused=true;this.ended=false;
  this.level=1;this.silent=false;this.rate=1;
  media.onended=()=>{if(this.rate!==1&&!this.paused)this.complete()};
 }
 get duration(){return this.rate===1?this.buffer.duration:this.media.duration}
 get currentTime(){
  if(this.paused)return this.pos;
  if(this.rate!==1)return this.media.currentTime;
  return clamp(this.offset+Math.max(0,this.ctx.currentTime-this.when),0,this.duration);
 }
 set currentTime(value){
  this.onseeking?.();
  this.ended=false;this.pos=clamp(value,0,this.duration);
  if(this.rate!==1)this.media.currentTime=this.pos;
  else if(!this.paused)this.launch(this.ctx.currentTime);
  this.onseeked?.();
 }
 get playbackRate(){return this.rate}
 set playbackRate(value){
  if(this.rate===value)return;
  const resume=!this.paused;this.pause();
  this.rate=this.media.playbackRate=value;
  if(value!==1){
   // Retain the browser's pitch correction for slower editing playback.
   if(!this.input){
    this.input=this.ctx.createMediaElementSource(this.media);
    this.input.connect(this.output);
   }
   this.media.currentTime=this.pos;
  }
  if(resume)this.play().catch(()=>toast('재생 속도를 바꿀 수 없습니다.'));
 }
 get volume(){return this.level}
 set volume(v){this.level=v;this.setGain()}
 get muted(){return this.silent}
 set muted(v){this.silent=v;this.setGain()}
 setGain(){
  this.output.gain.value=this.silent?0:this.level;
  this.onvolumechange?.();
 }
 fade(from,to,start,end){
  const gain=this.envelope.gain;
  gain.cancelScheduledValues(0);
  gain.setValueAtTime(from,0);
  gain.setValueAtTime(from,start);
  gain.linearRampToValueAtTime(to,end);
 }
 resetFade(){
  const gain=this.envelope.gain;gain.cancelScheduledValues(0);gain.value=1;
 }
 stopVoice(){
  if(!this.node)return;
  this.node.onended=null;this.node.stop();this.node.disconnect();this.node=null;
 }
 launch(when){
  this.stopVoice();this.ended=false;this.paused=false;
  Object.assign(this,scheduleAudio(this.ctx,this.buffer,this.envelope,when,this.pos));
  const voice=this.node;
  voice.onended=()=>{if(this.node===voice)this.complete()};
 }
 complete(){
  this.stopVoice();this.pos=this.duration;this.paused=this.ended=true;
  this.onpause?.();this.onended?.();
 }
 async play(){
  if(!this.paused)return;
  if(this.ended)this.currentTime=0;
  if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
  if(this.rate===1)this.launch(this.ctx.currentTime);
  else{
   this.paused=false;
   try{await this.media.play()}catch(e){this.paused=true;throw e}
  }
  if(!this.paused)this.onplay?.();
 }
 pause(){
  if(this.paused)return;
  this.pos=this.currentTime;this.paused=true;
  this.stopVoice();this.media.pause();this.onpause?.();
 }
}
async function preparePack(pack,valid){
 const media=new Audio(),src=URL.createObjectURL(pack.file);
 try{
  await new Promise((resolve,reject)=>{
   const fail=()=>reject(Error('음원 형식을 확인해 주세요.'));
   const timer=setTimeout(fail,12000);
   media.onloadedmetadata=()=>{clearTimeout(timer);Number.isFinite(media.duration)&&media.duration>0?resolve():fail()};
   media.onerror=()=>{clearTimeout(timer);fail()};
   media.preload='metadata';media.src=src;media.load();
  });
  media.onloadedmetadata=media.onerror=null;
  let el=media;
  if(valid()&&config.warm&&config.gapless&&media.duration<=600&&pack.file.size<=100*1024*1024){
   try{
    if(!activeGraph){activeGraph=makeGraph(new AudioContext());previewBank=null;connectAudio(audio);syncEQ(false)}
    const ctx=activeGraph.ctx;
    if(media.duration*ctx.sampleRate*8<=240*1024*1024){
     const bytes=await pack.file.arrayBuffer();
     if(valid()){
      const pcm=await ctx.decodeAudioData(bytes);
      if(valid()&&pcm.length&&Math.abs(pcm.duration-media.duration)<0.25){
       pack.peaks=pack.generatedAudio?.peaks||samplePeaks(pcm.getChannelData(0));
       el=new PcmDeck(media,pcm);
      }
     }
    }
   }catch{ /* Keep the native decoder if buffering is unavailable. */ }
  }
  if(el===media)media.preload='auto';
  return {t:pack.t,pack,el,src};
 }catch(error){releasePlayer(media,src);throw error}
}
function cancelJoin(){
 if(!warmSlot?.reserved)return;
 if(warmSlot.overlap){
  audio.resetFade();warmSlot.el.resetFade();warmSlot.overlap=0;
 }
 warmSlot.reserved=false;
 warmSlot.el.pause();warmSlot.el.currentTime=0;
}
function syncJoinVolume(){
 if(!warmSlot?.reserved)return;
 warmSlot.el.volume=audio.volume;warmSlot.el.muted=audio.muted;
}
function reserveJoin(slot,seconds=0){
 if(!config.gapless||slot.reserved||!(audio instanceof PcmDeck)||!(slot.el instanceof PcmDeck)||
   audio.playbackRate!==1||audio.endAt<=audio.ctx.currentTime)return;
 slot.reserved=true;syncJoinVolume();
 const start=Math.max(audio.ctx.currentTime,audio.endAt-seconds);
 slot.el.launch(start);
 if(seconds){
  const hz=audio.ctx.sampleRate;
   slot.overlap=(Math.round(audio.endAt*hz)-Math.round(slot.el.when*hz))/hz;
  audio.fade(1,0,slot.el.when,audio.endAt);
  slot.el.fade(0,1,slot.el.when,audio.endAt);
 }
}
