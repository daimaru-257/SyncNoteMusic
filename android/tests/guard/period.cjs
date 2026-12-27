// Read 48 kHz stereo signed 16-bit PCM. Compare adjacent periods on both channels.
const fs=require('fs'),path=require('path');
const dir=process.argv[2]||'build/sound413';
const rows=JSON.parse(fs.readFileSync(path.join(dir,'results.json')));
for(const r of rows.filter(t=>t.len)){
 const b=fs.readFileSync(path.join(dir,r.name+'.pcm'));
 const n=b.length/4,N=Math.round(48*r.len/r.rate);
 const left=i=>b.readInt16LE(i*4);
 let a=0,z=n-1;
 while(a<z&&Math.abs(left(a))<31)a++;
 while(z>a&&Math.abs(left(z))<31)z--;
 a+=12000;z-=12000;
 let best=0,lag=0;
 for(let k=N-32;k<=N+32;k++){
  let xy=0,e=0;
  for(let i=a;i<z-k;i+=4){
   for(let c=0;c<2;c++){
    let v=b.readInt16LE(i*4+2*c),w=b.readInt16LE((i+k)*4+2*c);
    xy+=v*w;e+=v*v+w*w;
   }
  }
  let corr=2*xy/e;
  if(corr>best){best=corr;lag=k}
 }
 r.period=lag/48;r.corr=best;r.cycles=Math.floor((z-a)/N);
 console.log(r.name,'period',r.period.toFixed(3),'ms corr',best.toFixed(5),'cycles',r.cycles,'spikes',r.hits,'quiet',(r.quiet/48).toFixed(3));
 if(Math.abs(lag-N)>1||best<0.98||r.cycles<4||r.quiet>=480||r.hits)process.exitCode=1;
}
fs.writeFileSync(path.join(dir,'measurements.json'),JSON.stringify(rows,null,2));
