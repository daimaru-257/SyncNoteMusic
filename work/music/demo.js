const demoLines=[
'하루가 저무는 창가에','붉은 노을이 내려앉아','조용히 눈을 감으면','바람에 실린 네 목소리',
'별이 머무는 이 밤에','우리의 노래가 흐르고','멀리 흩어진 작은 빛들이','하나둘 길을 비추네',
'한 걸음 더 너에게로','푸른 밤을 건너서','잊고 지냈던 그 여름날','함께 걷던 길을 따라',
'잠든 호수 위에 번지는','작은 달빛을 담아서','네가 있는 저 하늘에','나의 마음을 띄워 보내',
'별이 머무는 이 밤에','우리의 노래가 흐르고','아침이 우리를 부를 때까지','이 빛을 기억해 줘'];
const demoText='[ti:별이 머무는 밤]\n[ar:SyncNote]\n'+demoLines.map((s,i)=>'['+clock(1000+4000*i)+']'+s).join('\n');
// A small original instrumental. Render once into a local PCM wave, including its waveform data.
function compose(){
 const rate=22050,N=rate*82,x=new Float32Array(N);
 const chords=[[50,57,61,66,69],[45,52,59,61,64],[47,54,57,62,66],[43,50,57,59,62],
 [42,49,52,57,61],[47,54,57,62,66],[43,50,54,59,62],[45,52,55,59,64]];
 const tune=[[78,76,73,69,73,76],[76,73,71,69,68,69],[74,73,71,66,69,73],[71,69,66,64,66,69],
 [73,76,78,81,76,73],[74,78,76,73,71,69],[71,74,76,78,76,71],[73,71,69,64,68,69]];
 const cache=new Map();
 function note(t,key,g,kind=0){
  const id=key+100*kind;
  if(!cache.has(id)){
   const f=440*Math.pow(2,(key-69)/12)*Math.PI*2;
   const sound=new Float32Array(rate*(kind===1?2.4:3.5));
   for(let j=0;j<sound.length;j++){
    const s=j/rate,p=f*s;
    const env=(1-Math.exp(-s*(kind===2?24:170)))*Math.exp(-s*(kind===1?2.9:1.65))*Math.min(1,(sound.length-j)/2000);
    sound[j]=env*(Math.sin(p+.42*Math.exp(-s*5)*Math.sin(2*p))+.22*Math.sin(2.002*p)+.085*Math.sin(3*p));
   }
   cache.set(id,sound);
  }
  const snd=cache.get(id);
  for(let j=0,k=Math.round(t*rate);j<snd.length&&k<N;j++,k++)x[k]+=g*snd[j];
 }
 for(let b=0;b<40;b++){
  const t=1+b*2,c=chords[b%8],v=0.86+.13*Math.sin(.85*b);
  note(t,c[0]-12,.155*v,2);
  c.forEach((k,i)=>note(t+i*.014,k,.06*v));
  [1,2,4,3,2,3,4,2].forEach((n,i)=>note(t+i*.25,c[n]+12,.045*v*(i%2?.62:1),1));
  if(b%2===0){
   const melody=tune[(b/2)%8];
   [0,.75,1,1.5,2.25,3].forEach((d,i)=>note(t+d,melody[i]+(b>=16&&b<24?12:0),(.15-i*.008)*v,1));
  }
 }
 note(0,69,.1);note(.5,73,.09);[38,50,57,61,66,74].forEach(k=>note(79,k,.1));
 const buf=new ArrayBuffer(44+N*2),dw=new DataView(buf);
 function tag(pos,str){[...str].forEach((c,i)=>dw.setUint8(pos+i,c.charCodeAt(0)))}
 tag(0,'RIFF');dw.setUint32(4,36+N*2,true);tag(8,'WAVEfmt ');dw.setUint32(16,16,true);
 dw.setUint16(20,1,true);dw.setUint16(22,1,true);dw.setUint32(24,rate,true);dw.setUint32(28,rate*2,true);
 dw.setUint16(32,2,true);dw.setUint16(34,16,true);tag(36,'data');dw.setUint32(40,N*2,true);
 for(let k=0;k<N;k++){
  if(k>rate*.375)x[k]+=.23*x[k-Math.round(rate*.375)];
  x[k]=clamp(x[k]*1.38,-1,1)*Math.min(1,(N-k)/rate);
  dw.setInt16(44+k*2,Math.round(32767*x[k]),true);
 }
 return {audio:new Blob([buf],{type:'audio/wav'}),peaks:samplePeaks(x)};
}
