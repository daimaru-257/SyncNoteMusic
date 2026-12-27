const fs=require('fs'), cp=require('child_process'),path=require('path'),assert=require('assert');
const root='build/sound415/',hz=48000;
const srcRate=22050;
for(const name of process.argv.slice(2)){
 const read=ext=>fs.readFileSync(root+name+ext);
 const log=read('.log').toString(),screen=read('View.txt').toString(),raw=read('.pcm');
 const [,ma,sa,mb,sb]=screen.match(/A (\d+):(\d+\.\d+)\s+–\s+B (\d+):(\d+\.\d+)/);
 const a=ma*60000+Math.round(sa*1000),b=mb*60000+Math.round(sb*1000);
 const speed=+log.match(/speed=([\d.]+)/)[1];
 assert(log.includes('streamVolume:3')&&log.includes('Devices: speaker(2)')&&log.includes('Muted: false'));
 const tracks=log.split(/\r?\n/).filter(l=>l.includes('yes')&&l.includes('10259')).map(l=>l.trim().replace(/^S\s+/,'').split(/\s+/));
 const under=tracks.map(t=>+t[24]),buffer=+tracks[0]?.[21];
 const f=root+name+'-reference.pcm';
 cp.execFileSync(path.join(process.env.JAVA_HOME,'bin/java.exe'),['-cp','build/tone','com.syncnote.music.LoopReference',String(a),String(b),String(speed),f]);
 const ref=fs.readFileSync(f),N=ref.length/2,P=N*hz/srcRate;
 const x=Int16Array.from({length:raw.length/4},(_,i)=>raw.readInt16LE(i*4));
 const y=new Int16Array(ref.buffer,ref.byteOffset,N);
 let t=x.findIndex(s=>Math.abs(s)>30),end=x.findLastIndex(s=>Math.abs(s)>30);
 const sample=i=>{let n=Math.floor(i),r=i-n;return y[n%N]*(1-r)+y[(n+1)%N]*r};
 const score=(start,offset,count,step)=>{
  let xy=0,xx=0,yy=0;
  for(let k=0;k<count;k+=step){
   const v=x[start+k],w=sample((offset+k)*srcRate/hz);
   xy+=v*w;xx+=v*v;yy+=w*w;
  }
  return xy/Math.sqrt(xx*yy||1);
 };
 let start=0,best=-1;
 for(let i=Math.max(0,t-2400);i<t+480;i++){let v=score(i,0,9600,19);if(v>best){best=v;start=i}}
 let phase=0;
 for(let d=-0.6;d<.61;d+=.02){let v=score(start+480,480+d,32000,5);if(v>best){best=v;phase=d}}
 let match=score(start+12000,12000+phase,end-start-24000,3);
 let quiet=0,running=0,peak=0,spikes=0;
 for(let i=start+12000;i<end-12000;i++){
  running=Math.abs(x[i])<33?running+1:0;quiet=Math.max(quiet,running);
  let d=Math.abs(x[i]-3*x[i-1]+3*x[i-2]-x[i-3]);peak=Math.max(d,peak);if(d>800)spikes++;
 }
 const seams=[];
 for(let k=1;start+k*P<end-12000;k++){
  const mid=Math.round(start+k*P-phase);let max=0,q=0,z=0;
  for(let i=mid-480;i<=mid+480;i++){
   max=Math.max(max,Math.abs(x[i]-3*x[i-1]+3*x[i-2]-x[i-3]));
   z=Math.abs(x[i])<33?z+1:0;q=Math.max(q,z);
  }
  const cor=score(mid-1440,mid-1440-start+phase,2880,1);
  seams.push({mid,max,quiet:q/48,cor});
 }
 let lag=0,corr=-1;
 for(let d=-12;d<=12;d++){
  const offset=Math.round(P)+d;
  let s=0,l=0,r=0;
  for(let i=start+12000;i+offset<end-12000;i+=13){const v=x[i],u=x[i+offset];s+=v*u;l+=v*v;r+=u*u}
  const m=s/Math.sqrt(l*r||1);if(m>corr){corr=m;lag=offset}
 }
 const report={name,a,b,speed,N,P,lag,period:lag/48,corr,start,phase,match,quiet:quiet/48,peak,spikes,under,buffer,seams,seconds:(end-start)/hz};
 console.log(JSON.stringify(report));fs.writeFileSync(root+name+'.json',JSON.stringify(report,null,2));
 if(match<.99||corr<.99||Math.abs(lag-P)>1||!seams.length||seams.some(s=>s.max>800||s.quiet>=10||s.cor<.98)||under.length<2||under.some(n=>n!==0))process.exitCode=1;
}
