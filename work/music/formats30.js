// File times are converted into absolute milliseconds, including word cues.
function read30(text,name=''){
 const kind=name.split('.').pop().toLowerCase();
 if(!['ttml','ass','yrc'].includes(kind))return parseLyrics(text);
 const d=parseLyrics(''),tag=t=>'<'+clock(t,true)+'>';
 d.sub=true;
 function add(a,b,value,i){
  if(!Number.isFinite(a)||a<0||(b!=null&&(!Number.isFinite(b)||b<=a))){d.notes.push((i+1)+'행의 시간 범위를 확인하세요.');return}
  if(d.rows.at(-1)?.start>a)d.notes.push((i+1)+'행이 시간 순서와 다릅니다.');
  d.rows.push({start:a,end:b,text:value.trim(),src:i});
 }
 if(kind==='ttml'){
  if(/<!DOCTYPE/i.test(text))throw Error('외부 선언이 포함된 TTML은 열 수 없습니다.');
  const xml=new DOMParser().parseFromString(text,'application/xml');
  if(xml.querySelector('parsererror'))throw Error('TTML 문법을 확인해 주세요.');
  const time=v=>{
   const m=/^(\d+(?:\.\d+)?)(h|m|s|ms)$/.exec(v||'');
   return m?Math.round(+m[1]*({h:3600000,m:60000,s:1000,ms:1}[m[2]])):parseTime(/^\d+:\d\d:\d\d$/.test(v)?v+'.000':v||'');
  };
  Array.from(xml.getElementsByTagNameNS('*','p')).forEach((p,i)=>{
   const a=time(p.getAttribute('begin')),b=p.hasAttribute('end')?time(p.getAttribute('end')):p.hasAttribute('dur')?a+time(p.getAttribute('dur')):null;
   const line=node=>Array.from(node.childNodes,n=>{
    if(n.nodeType===3||n.nodeType===4)return n.textContent;
    if(n.nodeType!==1)return '';
    if(n.localName==='br')return ' || ';
    const t=time(n.getAttribute('begin'));
    return (isFinite(t)?tag(t):'')+line(n);
   }).join('');
   add(a,b,line(p).replace(/[\r\n\t]+/g,' '),i);
  });
 }else{
  let events=false,keys='layer,start,end,style,name,marginl,marginr,marginv,effect,text'.split(',');
  text.split(/\r?\n/).forEach((line,i)=>{
   if(kind==='ass'){
    if(/^\[/.test(line.trim()))events=/^\[events\]/i.test(line.trim());
    if(events&&/^Format:/i.test(line))keys=line.slice(7).toLowerCase().split(',').map(x=>x.trim());
    if(!/^Dialogue:/i.test(line))return;
    const fields=line.slice(9).trim().split(','),at=k=>fields[keys.indexOf(k)]?.trim()||'';
    const a=parseTime(at('start')),b=parseTime(at('end'));let t=a;
    const value=fields.slice(keys.indexOf('text')).join(',').replace(/\{([^}]+)\}/g,(_,code)=>{
     const m=/\\k[fo]?(\d+)/i.exec(code);if(!m)return '';
     const r=tag(t);t+=+m[1]*10;return r;
    }).replace(/\\[Nn]/g,' || ').replace(/\\h/g,' ');
    add(a,b,value,i);
   }else{
    const m=/^\[(\d+),(\d+)\](.*)$/.exec(line.trim());
    if(m)add(+m[1],+m[1]+ +m[2],m[3].replace(/\((\d+),\d+,-?\d+\)/g,(_,v)=>tag(+v)),i);
    else if(line.trim()&&!/^\s*(\{|[[]\w+:)/.test(line))d.notes.push((i+1)+'행의 YRC 시간을 확인하세요.');
   }
  });
 }
 d.rows.sort((a,b)=>a.start-b.start);d.raw=exportLyrics(d,0);
 return d;
}
function write30(rows,kind,length){
 const xml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const ass=t=>Math.floor(t/3600000)+':'+pad(Math.floor(t/60000)%60)+':'+pad(Math.floor(t/1000)%60)+'.'+pad(Math.floor(t/10)%100);
 const list=rows.map((r,i)=>{
  const a=r.start,b=r.end??rows[i+1]?.start??(length>a?length:a+3000);
  if(a<0||b<=a)throw Error((i+1)+'행의 시간 범위를 확인하세요.');
  const segments=[];let t=a,k=0;
  for(const m of r.text.matchAll(wordPattern)){
   if(m.index>k)segments.push([t,r.text.slice(k,m.index)]);
   t=parseTime(m[1]);k=m.index+m[0].length;
  }
  if(k<r.text.length)segments.push([t,r.text.slice(k)]);
  const body=segments.map(([start,s],j)=>{
   const end=segments[j+1]?.[0]??b,d=Math.max(0,end-start);
   if(kind==='ttml')return '<span begin="'+start+'ms" end="'+end+'ms">'+xml(s)+'</span>';
   if(kind==='yrc')return '('+start+','+d+',0)'+s;
   return '{\\k'+(Math.floor(end/10)-Math.floor(start/10))+'}'+s.replace(/[{}]/g,'');
  }).join('');
  if(kind==='ttml')return '<p begin="'+a+'ms" end="'+b+'ms">'+body+'</p>';
  if(kind==='yrc')return '['+a+','+(b-a)+']'+body;
  return 'Dialogue: 0,'+ass(a)+','+ass(b)+',Default,,0,0,0,,'+body;
 }).join('\r\n');
 if(kind==='ass')return '[Script Info]\r\nScriptType: v4.00+\r\n[V4+ Styles]\r\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\r\nStyle: Default,Malgun Gothic,22,&H00FFFFFF,&H0000FFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,1,0,2,10,10,10,1\r\n[Events]\r\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\r\n'+list;
 return kind==='ttml'?'<?xml version="1.0" encoding="UTF-8"?>\r\n<tt xmlns="http://www.w3.org/ns/ttml" xml:lang="und" xml:space="preserve"><body><div>\r\n'+list+'\r\n</div></body></tt>':list;
}
