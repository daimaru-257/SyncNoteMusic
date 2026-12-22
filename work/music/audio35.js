let cue35=null,cueRows35=[];
function parseCue35(text,files){
 const byName=new Map(files.map(t=>[normalize35(t.filename),t.id]));
 let current='',row=null,artist='',last=null;
 const rows=[];
 for(const line of text.replace(/^\uFEFF/,'').split(/\r?\n/)){
  const s=line.trim();
  let m=/^FILE\s+(?:"([^"]+)"|(.+))\s+\w+$/i.exec(s);
  if(m){current=byName.get(normalize35((m[1]||m[2]).replace(/^\.[\\/]/,'')));row=null;last=null;continue}
  if((m=/^TRACK\s+(\d+)\s+(\w+)/i.exec(s))){
   row=m[2].toUpperCase()==='AUDIO'?{number:+m[1],id:current,artist,title:''}:null;continue;
  }
  if((m=/^(TITLE|PERFORMER)\s+(.+)$/i.exec(s))){
   const value=m[2].replace(/^"|"$/g,'');
   if(m[1].toUpperCase()==='TITLE'){if(row)row.title=value}
   else if(row)row.artist=value;else artist=value;
  }
  if(row&&(m=/^INDEX\s+01\s+(\d+):(\d\d):(\d\d)$/i.exec(s))){
   if(!current)throw Error('CUE의 FILE 항목과 같은 폴더의 음원을 보관함에 추가하세요.');
   const pos=(+m[1]*60+ +m[2])*1000+Math.round(+m[3]*1000/75);
   if(+m[2]>=60||+m[3]>=75||last!==null&&pos<=last)throw Error('INDEX 01의 분, 초, 프레임 또는 순서를 확인하세요.');
   last=pos;rows.push({...row,pos});row=null;
  }
 }
 if(!rows.length)throw Error('CUE에서 INDEX 01이 있는 오디오 트랙을 찾지 못했습니다.');
 return rows;
}
function endCue35(){
 if(!cue35)return;cue35=null;$('cueExit35').hidden=true;
 if(nowTrack){all('.songName').forEach(el=>el.textContent=nowTrack.title);document.title='SyncNote Music · '+nowTrack.title}
 dropWarm();
}
function paintCue35(ms){
 const c=cue35;if(!c||c.busy||nowTrack?.id!==c.id)return;
 let i=c.index;
 while(c.rows[i+1]?.id===c.id&&c.rows[i+1].pos<=ms)i++;
 while(i>0&&c.rows[i-1]?.id===c.id&&ms<c.rows[i].pos)i--;
 c.index=i;if(c.painted===i)return;c.painted=i;
 const r=c.rows[i],title=pad(r.number)+' · '+(r.title||nowTrack.title);
 show('cueExit35','CUE '+pad(r.number));$('cueExit35').hidden=false;
 all('.songName').forEach(el=>el.textContent=title);document.title='SyncNote Music · '+title;
}
async function startCue35(rows,index){
 const r=rows[index],t=findById(r.id);
 if(!t)return toast('현재 보관함에 연결된 음원이 없습니다.');
 if(dirty||stage31||beat||lab30)return toast('먼저 편집을 마쳐 주세요.');
 const c=cue35={id:t.id,index,rows,busy:true};
 dropWarm();
 if(!live(t)&&!await choose(t,false)){if(cue35===c)endCue35();return}
 if(cue35!==c)return;
 if(r.pos>=duration){endCue35();toast('CUE 시각이 음원 길이를 벗어납니다.');return}
 c.busy=false;seek(r.pos);paintCue35(r.pos);start();
}
function cueSkip35(by,ended=false){
 const c=cue35;if(!c)return false;
 if(c.busy)return true;
 if(ended&&repeatMode===2){startCue35(c.rows,c.index);return true}
 let i=c.index+by;
 if(i<0||i>=c.rows.length){
  if(ended&&!repeatMode){endCue35();return true}
  i=(i+c.rows.length)%c.rows.length;
 }
 startCue35(c.rows,i);return true;
}
function drawCue35(){
 const root=$('cueList35');root.replaceChildren();
 cueRows35.forEach((r,i)=>item35(root,clock(r.pos,true),pad(r.number)+' · '+(r.title||'이름 없는 트랙'),[r.artist,findById(r.id)?.filename].filter(Boolean).join(' · '),()=>{
  $('vault35').close();startCue35(cueRows35,i)
 },false,'재생'));
}
// Compare normalized spectra in short windows at fixed positions. No network or learned models.
function signature35(buf){
 const a=buf.getChannelData(0),b=buf.getChannelData(buf.numberOfChannels-1);
 const frames=new Uint8Array(36*36),hz=buf.sampleRate;
 for(let i=0;i<36;i++){
  const index=Math.round((.06+.88*i/35)*a.length);
  const energy=spectrum31(a,index),right=a===b?null:spectrum31(b,index),vec=new Float32Array(36);
  for(let k=1;k<energy.length;k++){
   const freq=k*hz/2048;
   if(freq<55||freq>=6800)continue;
   const j=Math.floor(5*Math.log2(freq/55));
   vec[j]+=energy[k]*energy[k]+(right?right[k]*right[k]:0);
  }
  let norm=0;
  for(let k=0;k<vec.length;k++){vec[k]=Math.sqrt(vec[k]);norm+=vec[k]**2}
  if(norm<1e-7)continue;
  for(let k=0;k<vec.length;k++)frames[i*36+k]=Math.round(255*vec[k]/Math.sqrt(norm));
 }
 return {frames,length:buf.duration};
}
function similarity35(a,b){
 if(Math.abs(a.length-b.length)>Math.max(1.5,.015*Math.min(a.length,b.length)))return 0;
 let sum=0,n=0;
 for(let i=0;i<a.frames.length;i+=36){
  let aa=0,bb=0,ab=0;
  for(let k=i;k<i+36;k++){
   const x=a.frames[k],y=b.frames[k];aa+=x*x;bb+=y*y;ab+=x*y;
  }
  if(!aa&&!bb)continue;
  n++;if(aa&&bb)sum+=ab/Math.sqrt(aa*bb);
 }
 return n<10?0:Math.min(1,sum/n);
}
function levels35(buf){
 let energy=0,peak=0;
 for(let j=0;j<buf.numberOfChannels;j++){
  const a=buf.getChannelData(j);
  for(let i=0;i<a.length;i++){energy+=a[i]*a[i];peak=Math.max(peak,Math.abs(a[i]))}
 }
 const db=v=>v?Math.round(200*Math.log10(v))/10:'−∞';
 return {rms:db(Math.sqrt(energy/(buf.length*buf.numberOfChannels))),peak:db(peak)};
}
async function data35(t,match){
 const demo=hasDemo(t);
 const info=demo?{}:await native28('inspect35',{key:t.id}).catch(()=>({}));
 if((info.ms>900000||t.size>160*1024*1024)){
  if(match)throw Error('지문 검사 한도 초과');
  return {info};
 }
 const file=demo?compose(t.demo).audio:await asFile('/music/'+t.id,t.filename);
 const buf=await new OfflineAudioContext(2,1,match?16000:Math.min(info.rate||44100,96000)).decodeAudioData(await file.arrayBuffer());
 if(match)return signature35(buf);
 if(demo)Object.assign(info,{rate:buf.sampleRate,channels:buf.numberOfChannels,bitrate:Math.round(file.size*8/buf.duration/1000)});
 return {info,levels:levels35(buf)};
}
async function audioScan35(job,match){
 const box=$('audioList35');box.replaceChildren();pairs35=[];$('pairs35').disabled=true;
 if(match&&range35.length<2)return say35('두 곡 이상을 선택하거나 검사 범위를 넓혀 주세요.');
 let n=0,failed=0,hits=0;
 const buckets=new Map(),ids=new Set();
 for(const t of range35){
  if(job.stop)break;
  say35((n+1)+' / '+range35.length+'곡 · '+t.title);
  try{
   const out=await data35(t,match);if(job.stop)break;
   if(!match){
    const {info:v,levels:l}=out;
    const fmt=[v.bitrate?v.bitrate+' kbps':null,v.rate?v.rate+' Hz':null,v.depth?v.depth+' bit':null,v.channels?v.channels+'채널':null].filter(Boolean).join(' · ');
    if(n<400)item35(box,(t.format||'').toUpperCase(),t.title,fmt+'\n'+(l?'평균 RMS '+l.rms+' dBFS · 피크 '+l.peak+' dBFS':'긴 음원 · 음량 분석 제외'),()=>results35([t],'음원 정보'));
   }else{
    const key=Math.floor(out.length/2),width=Math.ceil(Math.max(1.5,out.length*.015)/2);
    for(let k=key-width;k<=key+width;k++)for(const previous of buckets.get(k)||[]){
     const score=similarity35(previous.out,out);
     if(score<.84)continue;
     ids.add(t.id);ids.add(previous.t.id);
     if(++hits<=300)item35(box,Math.round(score*100)+'%',previous.t.title+' / '+t.title,previous.t.filename+' · '+t.filename,()=>results35([previous.t,t],'유사 음원 후보'),true);
    }
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push({t,out});
   }
  }catch(e){if(failed++<50)item35(box,'제외',t.title,e.message,null,true)}
  n++;await wait35();
 }
 pairs35=range35.filter(t=>ids.has(t.id));$('pairs35').disabled=!pairs35.length;
 say35((job.stop?'중단 · ':'')+n+'곡 검사 · '+(match?hits+'쌍 후보 · ':'')+failed+'곡 제외'+(match?hits>300?' · 첫 300쌍 표시':'':n>400?' · 첫 400곡 표시':''));
}
function initAudio35(){
 on('cueOpen35',()=>task35(async()=>{
  const file=await native28('cue35');if(!file)return;
  const rows=parseCue35(file.text,file.files);cueRows35=rows;drawCue35();say35(rows.length+'개 트랙을 읽었습니다.');
 }));
 on('cueExit35',()=>open35(4));on('cueEnd35',()=>{endCue35();say35('원래 음원 기준으로 돌아왔습니다.')});
 on('quality35',()=>task35(job=>audioScan35(job,false),true));
 on('similar35',()=>task35(job=>audioScan35(job,true),true));
 on('pairs35',()=>results35(pairs35,'유사 음원 후보'));
}
