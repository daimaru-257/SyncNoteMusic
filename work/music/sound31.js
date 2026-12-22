let stage31=null;
let gainMode31=getPref('gain31','off');
function level31(track,buffer){
 if(gainMode31==='off')return {db:0,factor:1,label:'보정 끔'};
 const album=gainMode31==='album'&&Number.isFinite(track.albumGain31);
 let db=album?track.albumGain31:track.gain31,peak=album?track.albumPeak31:track.peak31;
 let label=album?'앨범 태그':'곡 태그';
 if(!Number.isFinite(db)){
  if(!buffer)return {db:0,factor:1,label:'태그 없음 · 원래 음량'};
  // Fallback for untagged decoded tracks: gated 100 ms RMS, capped by sample peak.
  if(!buffer.stats31){
   const blocks=[],hop=Math.round(buffer.sampleRate/10);
   peak=0;
   for(let c=0;c<Math.min(2,buffer.numberOfChannels);c++){
    const data=buffer.getChannelData(c);
    for(let i=0;i<data.length;i+=hop){
     let power=0;const end=Math.min(data.length,i+hop);
     for(let k=i;k<end;k++){power+=data[k]*data[k];peak=Math.max(peak,Math.abs(data[k]))}
     if(power>1e-7*(end-i))blocks.push(power/(end-i));
    }
   }
   const mean=a=>a.reduce((n,p)=>n+p,0)/Math.max(1,a.length);
   const gate=mean(blocks)*.1,rms=mean(blocks.filter(p=>p>=gate));
   buffer.stats31={db:rms?-18-10*Math.log10(rms):0,peak};
  }
  ({db,peak}=buffer.stats31);label='RMS 추정';
 }
 db=clamp(db,-30,12);
 if(peak>0)db=Math.min(db,-20*Math.log10(peak));
 return {db,factor:10**(db/20),label:label+' · '+(db>0?'+':'')+db.toFixed(1)+' dB'};
}
function applyLevel31(el,t){
 if(!el||!t)return;
 if(!activeGraph&&gainMode31!=='off'){
  activeGraph=makeGraph(new AudioContext());previewBank=null;connectAudio(audio);syncEQ(false);
 }
 if(!activeGraph)return;
 connectAudio(el);
 const amount=level31(t,el.buffer).factor;
 if(el.paused)el.level31.gain.value=amount;
 else el.level31.gain.setTargetAtTime(amount,activeGraph.ctx.currentTime,.025);
}
// Resample short grains and align each overlap to the previous waveform.
// Both channels share the same lag to preserve the stereo image.
async function pitchShift31(buffer,keys,progress=()=>{},cancel=()=>false){
 if(!keys)return buffer;
 const ratio=2**(keys/12),rate=buffer.sampleRate,n=buffer.length;
 const channels=Math.min(2,buffer.numberOfChannels),out=new AudioBuffer({sampleRate:rate,length:n,numberOfChannels:channels});
 const src=Array.from({length:channels},(_,i)=>buffer.getChannelData(i)),dest=src.map((_,i)=>out.getChannelData(i));
 const hop=Math.round(rate*.024),search=Math.round(rate*.009);
 const fade=Float32Array.from({length:hop},(_,i)=>.5-.5*Math.cos(Math.PI*i/hop));
 for(let base=0,step=0;base<n;base+=hop,step++){
  let best=base,score=-Infinity;
  if(base>0&&base+Math.max(hop,hop*ratio)+search<n){
   for(let d=-search;d<=search;d+=3){
    let dot=0,pow=1e-9;
    for(let j=0;j<hop;j+=16){
     const v=src[0][base+d+Math.floor(j*ratio)];
     dot+=v*dest[0][base+j];pow+=v*v;
    }
    const value=dot/Math.sqrt(pow)-Math.abs(d)*.00001;
    if(value>score){score=value;best=base+d}
   }
  }
  for(let c=0;c<channels;c++){
   const a=src[c],b=dest[c];
   for(let i=0;i<2*hop&&base+i<n;i++){
    const at=best+i*ratio,j=Math.floor(at),p=at-j;
    const v=(a[j]||0)*(1-p)+(a[j+1]||0)*p;
    const f=base&&i<hop?fade[i]:1;
    b[base+i]=b[base+i]*(1-f)+v*f;
   }
  }
  if(step%48===0){
   if(cancel())return null;
   progress(base/n);await new Promise(resolve=>setTimeout(resolve,0));
  }
 }
 return out;
}
function stageTime31(){
 const s=stage31;
 if(!s)return 0;
 return s.node?Math.min(duration,s.start+(s.ctx.currentTime-s.when)*1000):s.time;
}
function pause31(){
 const s=stage31;if(!s)return;
 s.time=stageTime31();s.job++;
 if(s.node){s.node.onended=null;s.node.stop();s.node.disconnect();s.node=null}
 if(s.exclusive){s.exclusive=false;native28('wasStop').catch(()=>{})}
 s.busy=false;show('play31','재생');paint31();
}
function leaveStage31(){
 const s=stage31;if(!s)return;
 pause31();s.cancel=true;cancelAnimationFrame(s.frame);s.ctx?.close();
 stage31=null;if(s.track===nowTrack)seek(s.time);
}
async function openStage31(){
 $('play31').disabled=$('karaoke31').disabled=true;
 $('lyric31').replaceChildren();$('spectrum31').width=1;show('track31','');show('before31','');show('after31','');
 $('gain31').value=gainMode31;show('level31','');
 if(!nowTrack||!duration)return status31('먼저 곡을 선택해 주세요.');
 if(duration>600000)return status31('스테이지는 10분 이내 음원에서 사용할 수 있습니다.');
 audio.pause();finishFade();dropWarm();
 const s=stage31={track:nowTrack,time:msNow(),buffers:[],job:0,rows:rows30(doc,delta),ready:false};
 $('source31').selectedIndex=0;
 for(const o of $('source31').options)o.disabled=o.index!==0;
 $('device31').value='shared';$('gain31').value=gainMode31;
 $('pitch31').value=0;show('resetPitch31','0');$('vol31').value=audio.muted?0:$('volume').value;
 show('track31',label(nowTrack));show('end31',shortTime(duration));$('seek31').max=duration;
 $('visual31').selectedIndex=getPref('visual31',0);
 $('play31').disabled=$('karaoke31').disabled=true;show('karaoke31','반주 만들기');show('play31','재생');
 status31('음원을 준비하고 있습니다…');
 try{
  const file=isDemo?generated.audio:await asFile('/music/'+s.track.id,s.track.filename);
  const pcm=await new OfflineAudioContext(2,1,44100).decodeAudioData(await file.arrayBuffer());
  if(stage31!==s)return;
  s.buffers=[pcm];s.ready=true;s.current=pcm;
  show('level31',level31(s.track,pcm).label);$('play31').disabled=$('karaoke31').disabled=false;
  status31('원곡은 바로 재생할 수 있습니다. 반주를 만들면 자동으로 노래방 모드로 전환됩니다.');
  function frame(){
   if(stage31!==s)return;
   paint31();s.frame=requestAnimationFrame(frame);
  }
  frame();
 }catch(e){if(s===stage31)status31(e.message)}
}
function paint31(){
 const s=stage31;if(!s?.ready)return;
 const actual=stageTime31(),ms=actual-delay33;$('seek31').value=actual;show('time31',shortTime(actual));
 const index=activeIndex(s.rows,ms),row=s.rows[index];
 if(index!==s.line){
  s.line=index;const el=$('lyric31');el.replaceChildren();s.words=[];
  show('before31',previewText(s.rows[index-1]?.text||''));
  show('after31',previewText(s.rows[index+1]?.text||''));
  const raw=unrole33(row?.text||'').split(' || ')[0],end=row?.end??s.rows[index+1]?.start??duration;
  if(!plain(raw).trim())el.textContent=index<0?s.track.title:'♪';
  else{
   let start=row.start,k=0;
   function append(text,stop){
    if(!text)return;
    const span=make('span','',text);el.append(span);s.words.push({span,start,stop});
   }
   for(const m of raw.matchAll(wordPattern)){
    const t=parseTime(m[1]);append(raw.slice(k,m.index),t);k=m.index+m[0].length;start=t;
   }
   append(raw.slice(k),end);
  }
 }
 for(const w of s.words)w.span.style.setProperty('--progress',clamp((ms-w.start)/Math.max(1,w.stop-w.start)*100,0,100)+'%');
 if(row?.end!=null)$('lyric31').style.opacity=ms>row.end?.18:1;else $('lyric31').style.opacity=1;
 const v=$('visual31').selectedIndex;
 if(s.paintAt!==Math.floor(ms/32)||s.vis!==v||s.width!==$('spectrum31').clientWidth||s.height!==$('spectrum31').clientHeight){
  s.paintAt=Math.floor(ms/32);s.vis=v;drawVisual31(s,actual,v);
 }
}
// Windowed radix-2 FFT on the current PCM playhead, also available in exclusive mode.
function spectrum31(a,at){
 const n=2048,x=new Float32Array(n),y=new Float32Array(n);
 for(let i=0,j=0;i<n;i++){
  x[j]=(a[at+i-n/2]||0)*(.5-.5*Math.cos(2*Math.PI*i/n));
  let bit=n>>1;while(j&bit){j^=bit;bit>>=1}j^=bit;
 }
 for(let size=2;size<=n;size*=2){
  for(let k=0;k<size/2;k++){
   const c=Math.cos(-2*Math.PI*k/size),d=Math.sin(-2*Math.PI*k/size);
   for(let i=k;i<n;i+=size){
    const j=i+size/2,r=c*x[j]-d*y[j],im=c*y[j]+d*x[j];
    x[j]=x[i]-r;y[j]=y[i]-im;x[i]+=r;y[i]+=im;
   }
  }
 }
 return Float32Array.from({length:n/2},(_,k)=>Math.hypot(x[k],y[k])/512);
}
function drawVisual31(s,ms,mode){
 const cv=$('spectrum31'),g=cv.getContext('2d'),r=devicePixelRatio||1;
 const w=s.width=cv.clientWidth,h=s.height=cv.clientHeight;
 if(!w||!h)return;
 cv.width=w*r;cv.height=h*r;g.scale(r,r);if(mode===3)return;
 const buf=s.current,a=buf.getChannelData(0),at=Math.round(ms*buf.sampleRate/1000);
 const grad=g.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#ad90ff');grad.addColorStop(1,'#64f8d4');
 g.strokeStyle=g.fillStyle=grad;g.globalAlpha=.54;
 if(mode===1){
  g.beginPath();g.lineWidth=2;
  for(let i=0;i<w;i++){const v=a[at+Math.floor((i/w-.5)*2048)]||0;g.lineTo(i,h*(.5+.45*v))}
  g.stroke();return;
 }
 const fft=spectrum31(a,at),count=mode===2?144:88;
 for(let i=0;i<count;i++){
  const lo=Math.floor(850**(i/count)),hi=Math.max(lo+1,Math.floor(850**((i+1)/count)));
  let peak=0;for(let j=lo;j<hi;j++)peak=Math.max(peak,fft[j]);
  const power=clamp((20*Math.log10(peak+1e-6)+70)/68,0,1);
  if(mode===2){
   g.save();g.translate(w/2,h/2);g.rotate(i*2*Math.PI/count);g.fillRect(-1,h*.29,2,3+power*h*.19);g.restore();
  }else{
   const bh=3+power*h*.29;g.beginPath();g.roundRect(i*w/count,h-61-bh,Math.max(2,w/count*.69),bh,4);g.fill();
  }
 }
}
function pcm31(buffer,from,count,gain){
 const a=buffer.getChannelData(0),b=buffer.getChannelData(buffer.numberOfChannels-1);
 const pcm=new Int16Array(count*2);
 for(let j=0;j<count;j++){
  pcm[j*2]=clamp(a[j+from]*gain*32768,-32768,32767);
  pcm[j*2+1]=clamp(b[j+from]*gain*32768,-32768,32767);
 }
 return pcm;
}
async function exclusive31(s,job,buffer,gain,rate){
 const valid=()=>s===stage31&&s.job===job;
 if(buffer.sampleRate!==rate){
  const offline=new OfflineAudioContext(2,Math.round(buffer.duration*rate),rate);
  const node=offline.createBufferSource();node.buffer=buffer;node.connect(offline.destination);node.start();
  buffer=await offline.startRendering();
 }
 if(!valid())return;
 s.exclusive=true;
 const from=Math.floor(s.time*rate/1000);
 await native28('wasBegin',{name:String(rate),number:buffer.length-from});
 for(let k=from;k<buffer.length;k+=rate*4){
  if(!valid())return;
  status31('독점 출력 준비 중 · '+Math.round(100*(k-from)/(buffer.length-from))+'%');
  const bytes=pcm31(buffer,k,Math.min(buffer.length-k,4*rate),gain);
  await native28('wasData',{content:encode30(bytes)});
 }
 if(!valid())return;
 if(s.ctx)await s.ctx.suspend();
 if(activeGraph?.ctx.state==='running')await activeGraph.ctx.suspend();
 if(!valid())return;
 await native28('wasPlay');
 if(!valid())return;
 s.busy=false;show('play31','일시 정지');status31('WASAPI 독점 · 기본 출력 장치 · 16 bit / '+rate+' Hz');
 while(valid()){
  const clock=await native28('wasClock');if(!valid())return;
  if(clock.error)throw Error(clock.error);
  s.time=(from+clock.position)*1000/rate;
  if(clock.done){pause31();s.time=duration;status31('재생을 마쳤습니다.');return}
  await new Promise(resolve=>setTimeout(resolve,32));
 }
}
async function play31(){
 const s=stage31;if(!s?.ready)return;
 if(s.node||s.busy||s.exclusive){pause31();status31('일시 정지');return}
 if(s.time>=duration-10)s.time=0;
 const job=++s.job,valid=()=>s===stage31&&s.job===job;
 s.busy=true;show('play31','중단');
 try{
  const src=s.buffers[$('source31').selectedIndex],keys=+$('pitch31').value;
  if(!s.cache||s.cache.src!==src||s.cache.keys!==keys){
   const result=await pitchShift31(src,keys,v=>status31('음정 조절 중 · '+Math.round(v*100)+'%'),()=>!valid());
   if(!valid())return;
   s.cache={src,keys,result};
  }
  s.current=s.cache.result;s.paintAt=null;
  const level=level31(s.track,s.buffers[0]);show('level31',level.label);
  const factor=level.factor*+$('vol31').value/100;
  if($('device31').value!=='shared')return await exclusive31(s,job,s.current,factor,+$('device31').value);
  s.ctx??=new AudioContext();await s.ctx.resume();if(!valid())return;
  s.gain??=s.ctx.createGain();s.gain.gain.value=factor;s.gain.connect(s.ctx.destination);
  s.node=s.ctx.createBufferSource();s.node.buffer=s.current;s.node.connect(s.gain);
  s.start=s.time;s.when=s.ctx.currentTime;s.node.start(0,s.start/1000);
  s.node.onended=()=>{if(valid()){pause31();s.time=duration}};
  s.busy=false;show('play31','일시 정지');status31('공유 출력 · '+$('source31').selectedOptions[0].text+' · '+keys+' 반음');
 }catch(e){if(valid()){pause31();status31(e.message)}}
}
async function karaoke31(){
 const s=stage31;if(!s?.ready)return;
 if(s.splitting){s.cancel=true;status31('분리를 중단하고 있습니다…');return}
 pause31();s.splitting=true;s.cancel=false;show('karaoke31','분리 중단');
 try{
  const pair=await separate30(s.buffers[0],v=>status31('보컬 분리 중 · '+Math.round(v*100)+'%'),()=>s.cancel||s!==stage31);
  if(s!==stage31)return;
  if(!pair){status31('분리를 중단했습니다.');return}
  pause31();s.buffers.push(pair[1],pair[0]);
  for(const o of $('source31').options)o.disabled=false;
  $('source31').selectedIndex=1;s.current=pair[1];s.paintAt=null;
  status31('반주가 준비됐습니다. 재생을 누르고 가사에 맞춰 노래하세요.');
 }catch(e){if(s===stage31)status31(e.message)}
 finally{s.splitting=false;if(s===stage31){show('karaoke31',s.buffers.length>1?'반주 준비됨':'반주 만들기');$('karaoke31').disabled=s.buffers.length>1}}
}
function initSound31(){
 on('play31',play31);on('karaoke31',karaoke31);
 on('large31',()=>{show('large31',$('suite31').classList.toggle('large31')?'작게 보기':'크게 보기')});
 $('visual31').onchange=()=>storePref('visual31',$('visual31').selectedIndex);
 $('seek31').oninput=e=>{
  const s=stage31;if(!s)return;
  const at=+e.target.value;s.continue??=!!(s.node||s.exclusive);pause31();s.time=at;paint31();
 };
 $('seek31').onchange=()=>{const s=stage31;if(!s)return;if(s.continue)play31();delete s.continue};
 function refresh(){
  const s=stage31;if(!s?.ready)return;
  const resume=!!s.node;pause31();s.current=s.buffers[$('source31').selectedIndex];s.paintAt=null;
  if(resume&&$('device31').value==='shared')play31();
  else status31('재생을 누르면 설정이 적용됩니다.');
 }
 $('source31').onchange=refresh;
 $('pitch31').oninput=e=>show('resetPitch31',(+e.target.value>0?'+':'')+e.target.value);
 $('pitch31').onchange=refresh;
 on('resetPitch31',()=>{$('pitch31').value=0;show('resetPitch31','0');refresh()});
 $('gain31').onchange=()=>{
  gainMode31=$('gain31').value;storePref('gain31',gainMode31);
  applyLevel31(audio,nowTrack);if(warmSlot?.el)applyLevel31(warmSlot.el,warmSlot.t);
  if(nowTrack)show('level31',level31(nowTrack,stage31?.buffers[0]).label);refresh();
 };
 $('vol31').oninput=()=>{
  if(stage31?.node)stage31.gain.gain.value=level31(stage31.track,stage31.buffers[0]).factor*+$('vol31').value/100;
  if(stage31?.exclusive){pause31();status31('음량을 변경했습니다. 재생을 눌러 독점 출력을 다시 시작하세요.')}
 };
 $('device31').onchange=async()=>{
  pause31();const hz=+$('device31').value;
  if(!hz)return status31('Windows 공유 출력');
  try{
   await native28('wasProbe',{number:hz});
   if(+$('device31').value===hz)status31('지원 형식입니다. 재생 중에는 다른 앱이 기본 출력 장치를 사용할 수 없습니다.');
  }catch(e){status31(e.message)}
 };
}
