function encode30(data){
 const bytes=new Uint8Array(data.buffer);let s='';
 for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(s);
}
async function separate30(buffer,progress,cancelled){
 const rate=44100,n=buffer.length,core=rate*8,margin=rate;
 const left=buffer.getChannelData(0),right=buffer.getChannelData(buffer.numberOfChannels>1?1:0);
 const pair=[0,1].map(()=>new AudioBuffer({length:n,sampleRate:rate,numberOfChannels:2}));
 const channels=pair.flatMap(b=>[b.getChannelData(0),b.getChannelData(1)]);
 try{
  for(let start=0;start<n;start+=core){
   if(cancelled())return;
   const count=Math.min(core,n-start),input=new Int16Array((count+2*margin)*2);
   for(let i=Math.max(0,start-margin);i<Math.min(n,start+count+margin);i++){
    const j=(i-start+margin)*2;
    input[j]=clamp(left[i]*32768,-32768,32767);input[j+1]=clamp(right[i]*32768,-32768,32767);
   }
   const data=atob(await native28('separate',{content:encode30(input)}));
   if(cancelled())return;
   const bytes=new Uint8Array(data.length);
   for(let i=0;i<bytes.length;i++)bytes[i]=data.charCodeAt(i);
   const result=new Int16Array(bytes.buffer);
   if(result.length!==input.length*2)throw Error('분리 결과의 길이가 다릅니다.');
   for(let c=0;c<4;c++)for(let i=0;i<count;i++)channels[c][start+i]=result[(i+margin)*4+c]/32768;
   progress((start+count)/n);
  }
  return pair;
 }finally{await native28('stopStems')}
}
// Estimate voice activity on 20 ms frames. This does not transcribe speech.
function energy30(buffer){
 const a=buffer.getChannelData(0),b=buffer.getChannelData(buffer.numberOfChannels-1);
 const hop=Math.round(buffer.sampleRate*.02),rms=[];
 for(let i=0;i<a.length;i+=hop){
  let sum=0;
  for(let j=i;j<Math.min(i+hop,a.length);j++)sum+=a[j]*a[j]+b[j]*b[j];
  rms.push(Math.sqrt(sum/(2*hop)));
 }
 const sorted=rms.slice().sort((x,y)=>x-y),p=q=>sorted[Math.floor(sorted.length*q)];
 const threshold=Math.max(.001,p(.9)*.145,Math.min(p(.12)*3,p(.9)*.44));
 const mass=[0],cues=[];let gap=25,last=-25;
 for(let i=0;i<rms.length;i++){
  const voiced=rms[i]>=threshold&&rms[i+1]>=threshold&&rms[i+2]>=threshold;
  if(voiced){
   const attack=rms[i]>Math.max(threshold*1.6,(rms[i-4]||0)*3);
   if((gap>=6||attack)&&i-last>=13){cues.push(i*20);last=i}
   gap=0;
  }else gap++;
  mass.push(mass[i]+(voiced?.6+.4*Math.min(1,rms[i]/p(.9)):0));
 }
 return {mass,cues};
}
function sync30(text,analysis){
 const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(!lines.length)throw Error('가사를 입력해 주세요.');
 const {mass,cues}=analysis,total=mass.at(-1);
 if(!cues.length||total<lines.length*4)throw Error('가사 줄 수에 비해 감지된 보컬이 부족합니다.');
 const weights=lines.map(s=>Math.max(2,Array.from(plain(s).split('||')[0].replace(/\s/g,'')).length));
 const sum=weights.reduce((a,b)=>a+b,0);
 let acc=0,prev=-100,i=0;
 return lines.map((text,j)=>{
  const goal=total*acc/sum;acc+=weights[j];
  while(i<mass.length-1&&(mass[i+1]<=goal||i*20<prev+80))i++;
  const ideal=i*20;
  let best=ideal,cost=Infinity;
  for(const t of cues){
   if(t<prev+80||Math.abs(t-ideal)>1300)continue;
   const score=Math.abs(t-ideal)+20*Math.abs(mass[t/20]-goal);
   if(score<cost){cost=score;best=t}
  }
  if(j===0)best=cues[0];
  if(best>=(mass.length-1)*20||best<=prev)throw Error('보컬 구간에 맞게 가사 줄 수를 줄여 주세요.');
  prev=best;return {start:best,end:null,text:plain(text)};
 });
}
function match30(row,cues){
 let best=null;
 for(const v of cues){
  if(v>row.start+1600)break;
  if(Math.abs(v-row.start)<=1600&&(best===null||Math.abs(v-row.start)<Math.abs(best-row.start)))best=v;
 }
 return best;
}
async function split30(){
 const l=lab30;
 if(l.busy){l.cancel=true;show('status30','중단 중…');return}
 if(!l.buffers[0])return tip30('음원 파형을 불러온 뒤 실행하세요.');
 l.busy=true;l.cancel=false;show('split30','분리 중단');show('status30','로컬 모델을 준비하고 있습니다…');
 $('progress30').value=0;
 try{
  const pair=await separate30(l.buffers[0],v=>{
   $('progress30').value=v;show('status30',Math.round(v*100)+'% · PC에서 처리 중');
  },()=>l!==lab30||l.cancel);
  if(l!==lab30)return;
  if(!pair){show('status30','분리를 중단했습니다.');return}
  l.buffers.push(...pair);l.analysis=energy30(pair[0]);
  for(const o of $('source30').options)o.disabled=false;
  $('source30').value='1';seek30(time30());draw30();
  show('status30','보컬 시작 후보 '+l.analysis.cues.length+'개 · 아래에서 원곡, 보컬, 반주를 바꿔 들으세요.');
  renderCues30();
 }catch(e){if(l===lab30)show('status30',e.message)}
 finally{l.busy=false;if(l===lab30){show('split30',l.analysis?'분리 완료':'보컬 분리 및 분석');$('split30').disabled=!!l.analysis}}
}
function renderCues30(){
 const l=lab30,box=$('cues30');box.replaceChildren();
 if(!l.analysis)return box.textContent='보컬을 분리하면 이곳에 줄별 분석 결과가 나타납니다.';
 l.rows.forEach((r,i)=>{
  if(!plain(r.text).trim())return;
  const t=match30(r,l.analysis.cues),diff=t-r.start,problem=t===null||Math.abs(diff)>=200;
  const row=make('div','cue30','');
  row.append(make('span','',previewText(r.text)),elementButton('',clock(r.start),()=>seek30(r.start)),make('span',problem?'warn30':'ok30',t===null?'미감지':signed30(diff)));
  if(t!==null&&diff)row.append(elementButton('','보정',()=>{l.selected=new Set([i]);move30(diff);seek30(t)},null,'보컬 시작 후보 '+clock(t)));
  box.append(row);
 });
}
