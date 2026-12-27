const fs=require('fs'),path=require('path'),assert=require('assert'),read=f=>fs.readFileSync(path.join(__dirname,f)),hz=48000,source=read('../assets/demo1.wav'),s=i=>source.readInt16LE(44+i*2);
const rows=[];
for(const [name,len,rate,a=28448] of [['speaker300',300,1],['speaker1000',1000,1],['shifted',1000,1,28431],['fast300',300,1.5],['fast1000',1000,1.5],['shiftedFast',1000,1.5,28431],['shifted125',1000,1.25,28431],['normal',0,1],['normalFast',0,1.5]]){
const b=read(name+'.pcm'),log=read(name+'.log').toString();assert(log.includes('Muted: false')&&log.includes('streamVolume:3')&&log.includes('Devices: speaker(2)')&&log.includes('speed='+rate));
const x=Int16Array.from({length:b.length/4},(_,i)=>b.readInt16LE(i*4));
const start=x.findIndex(v=>Math.abs(v)>30)+12000,end=x.findLastIndex(v=>Math.abs(v)>30)-12000;
const peaks=[];let z=0,maxSilence=0,maxPeak=0,md=0,maxJump=0,run=0,quiet=0;
for(let i=start;i<end;i++){
 const d=Math.abs(x[i]-3*x[i-1]+3*x[i-2]-x[i-3]);md=Math.max(md,d);maxJump=Math.max(maxJump,Math.abs(x[i]-x[i-1]));
 maxPeak=Math.max(maxPeak,Math.abs(x[i]));if(!x[i])z++;else z=0;maxSilence=Math.max(maxSilence,z);if(Math.abs(x[i])<33)run++;else run=0;quiet=Math.max(run,quiet);
 if(d<=800)continue;if(peaks.length&&i-peaks.at(-1)[0]<240){if(d>peaks.at(-1)[1])peaks[peaks.length-1]=[i,d]}else peaks.push([i,d]);
}
let at=Math.ceil(a*22050/1000),N=Math.ceil((a+len)*22050/1000)-at,delta=Math.abs(s(at)-s(at+N-1)),snap=[];
if(rate===1&&len){
 const P=len*48; let best=Infinity,index;
 for(let i=start;i<start+P;i++){
  let diff=0;for(let j=4;j<7000;j+=11){const t=j*22050/48000,k=Math.floor(t),v=s(at+k)+(s(at+k+1)-s(at+k))*(t-k);diff+=(v-x[i+j])**2;if(diff>best)break}
  if(diff<best){best=diff;index=i}
 }
 for(let i=index;i<end;i+=P){
 let M=0;for(let k=i-16;k<=i+16;k++)M=Math.max(M,Math.abs(x[k]-x[k-1]));snap.push([i,M]);
 }
}
const r={name,len,rate,a,duration:+((end-start)/hz).toFixed(2),maxSilence,quiet,maxPeak,md,maxJump,hits:peaks.length,grid:peaks.filter(([i])=>[706,707,708,709].includes(i%1024)).length,delta,snap};console.log(JSON.stringify(r));rows.push({...r,peaks});
}
fs.writeFileSync(path.join(__dirname,'results.json'),JSON.stringify(rows));
