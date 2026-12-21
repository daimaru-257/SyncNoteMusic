// ID3v2.3 / v2.4 text frames. https://github.com/id3/ID3v2.4/blob/master/id3v2.4.0-frames.txt
function number4(a,i,safe=false){
 const b=safe?128:256;
 return ((a[i]*b+a[i+1])*b+a[i+2])*b+a[i+3];
}
function unstuff(bytes){return bytes.filter((x,i)=>x!==0||bytes[i-1]!==255)}
function lyricFrame(frame,sylt){
 const enc=frame[0],wide=enc===1||enc===2,step=wide?2:1;
 if(enc>3||(sylt&&frame[4]!==2))return null;
 let encoding=['windows-1252','utf-16le','utf-16be','utf-8'][enc],pos=sylt?6:4;
 function string(){
  const begin=pos;
  while(pos<frame.length&&(frame[pos]!==0||(wide&&frame[pos+1]!==0)))pos+=step;
  const part=frame.subarray(begin,pos);pos+=step;
  if(enc===1&&part[0]===254&&part[1]===255)encoding='utf-16be';
  if(enc===1&&part[0]===255&&part[1]===254)encoding='utf-16le';
  return new TextDecoder(encoding).decode(part);
 }
 string();
 if(!sylt){
  const d=parseLyrics(string());
  return d.rows.length?d:null;
 }
 const tokens=[];
 while(pos<frame.length&&tokens.length<30000){
  const s=string();if(pos+4>frame.length)break;
  const t=number4(frame,pos);pos+=4;
  tokens.push({s,t});
 }
 if(!tokens.length)return null;
 const withBreaks=tokens.some(x=>/[\r\n]/.test(x.s));
 const result=[];let parts=[];
 function flush(){
  if(parts.length){
   const lyrics=parts.map(p=>(parts.length>1?'<'+clock(p.t,true)+'>':'')+p.s).join('');
   result.push('['+clock(parts[0].t,true)+']'+lyrics);parts=[];
  }
 }
 for(const {s,t} of tokens){
  const pieces=s.split(/\r\n?|\n/);
  pieces.forEach((part,i)=>{if(i)flush();if(part)parts.push({s:part,t})});
  if(!withBreaks)flush();
 }
 flush();
 return result.length?parseLyrics(result.join('\n')):null;
}
async function embeddedLyrics(file){
 try{
  const head=new Uint8Array(await file.slice(0,10).arrayBuffer()),v=head[3];
  if(head.length!==10||String.fromCharCode(...head.slice(0,3))!=='ID3'||![3,4].includes(v))return null;
  const size=number4(head,6,true);if(size>24*1024*1024)return null;
  let a=new Uint8Array(await file.slice(10,10+size).arrayBuffer()),p=0;
  if(v===3&&(head[5]&128))a=unstuff(a);
  if(head[5]&64)p=number4(a,0,v===4)+(v===3?4:0);
  let best=null;
  while(p+10<=a.length){
   const tag=String.fromCharCode(...a.subarray(p,p+4)),len=number4(a,p+4,v===4),flags=a[p+9];
   p+=10;if(!len||p+len>a.length)break;
   if((tag==='SYLT'||tag==='USLT')&&len<5*1024*1024&&!(flags&(v===4?76:224))){
    let data=a.subarray(p,p+len);
    if(v===4&&((flags&2)||(head[5]&128)))data=unstuff(data);
    if(v===4&&(flags&1))data=data.subarray(4);
    const parsed=lyricFrame(data,tag==='SYLT');
    if(parsed&&tag==='SYLT')return parsed;
    if(parsed)best=parsed;
   }
   p+=len;
  }
  return best;
 }catch{return null}
}
