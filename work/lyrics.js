'use strict';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const pad=n=>String(n).padStart(2,'0');
function clock(ms,exact=false){
  const t=Math.round(Math.abs(ms));
  return (ms<0?'-':'')+pad(Math.floor(t/60000))+':'+pad(Math.floor(t/1000)%60)+'.'+String(t%1000).padStart(3,'0').slice(0,exact && t%10?3:2);
}
function parseTime(s){
  // A colon sometimes replaces the decimal point in an LRC timestamp.
  if(/^\d{1,5}:\d\d:\d{2,3}$/.test(s.trim()))s=s.trim().replace(/:(\d{2,3})$/,'.$1');
  const m=/^(?:(\d{1,3}):)?(\d{1,5}):([0-5]?\d)(?:[.,:](\d{1,3}))?$/.exec(s.trim());
  if(!m || (m[1] && +m[2]>59))return NaN;
  return ((+m[1]||0)*3600 + (+m[2])*60 + (+m[3]))*1000 + Number((m[4]||'').padEnd(3,'0'));
}
const wordPattern=/<(\d{1,5}:\d{1,2}(?:[.,:]\d{1,3})?)>/g;
const plain=s=>s.replace(wordPattern,(m,t)=>isFinite(parseTime(t))?'':m);
const shiftWords=(s,ms)=>s.replace(wordPattern,(m,t)=>isFinite(parseTime(t))?'<'+clock(Math.max(0,parseTime(t)+ms),true)+'>':m);
function parseLyrics(source){
  const raw=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const rows=[],notes=[],meta=[],lines=raw.split('\n');
  const sub=/^\s*WEBVTT\b/.test(raw)||/^\s*\d+:\d+[:.,\d]*\s*-->/m.test(raw);
  const subTime=s=>parseTime(/^\d+:\d\d:\d\d$/.test(s.trim())?s.trim()+'.000':s);
  let adjust=0, artist='',title='',previous=-1;
  function add(start,text,src,end=null){
    rows.push({start,text,src,end});
  }
  if(sub){
    let id=0;
    for(const part of raw.trim().split(/\n[ \t]*\n+/)){
      const block=part.split('\n');
      if(/^(WEBVTT|NOTE|STYLE|REGION)\b/.test(block[0]))continue;
      id++;
      const k=block.findIndex(l=>l.includes('-->'));
      const pair=(block[k]||'').trim().split(/\s*-->\s*/);
      const a=subTime(pair[0]),b=subTime((pair[1]||'').split(/\s/)[0]);
      if(!isFinite(a)||!isFinite(b)||b<=a){notes.push(id+'번째 자막의 시간을 읽을 수 없습니다.');continue}
      if(previous>a)notes.push(id+'번째 자막의 시작 시간이 이전보다 빠릅니다.');
      previous=a;
      add(a,block.slice(k+1).join(' ').replace(/<[^>]+>/g,'').trim(),id-1,b);
    }
  }else{
    lines.forEach((line,src)=>{
      let s=line.trim();if(!s)return;
      const tag=/^\[([a-zA-Z][\w-]*)\s*:(.*?)\]$/.exec(s);
      if(tag){
        const value=tag[2].trim(),key=tag[1].toLowerCase();
        if(key==='offset'){
          if(/^[+-]?\d{1,9}$/.test(value))adjust=-Number(value);
          else notes.push((src+1)+'행의 offset 값이 올바르지 않습니다.');
        }else{
          if(key==='ar')artist=value;
          if(key==='ti')title=value;
          meta.push(s);
        }
        return;
      }
      const tags=[];
      for(;;){
        const m=/^\[([^\]]+)\]\s*/.exec(s);
        if(!m || !isFinite(parseTime(m[1])))break;
        tags.push(parseTime(m[1]));s=s.slice(m[0].length);
      }
      if(!tags.length){notes.push((src+1)+'행에 유효한 시간이 없습니다.  '+line.slice(0,48));return}
      if(tags[0]<previous)notes.push((src+1)+'행이 시간 순서와 다릅니다.');
      previous=tags[0];tags.forEach(t=>add(t,s,src));
    });
  }
  rows.sort((a,b)=>a.start-b.start);
  return {raw,rows,meta,notes,sub,adjust,title,artist};
}
function diagnose(doc,delta,length){
  const messages=doc.notes.slice(), bad=new Set();
  doc.rows.forEach((r,i)=>{
    const t=r.start+doc.adjust+delta,p=doc.rows[i-1];
    const report=msg=>{bad.add(i);messages.push(clock(t,true)+'  '+msg+'  '+plain(r.text).slice(0,28))};
    if(t<0)report('0초보다 앞섭니다.');
    if(length && t>=length)report('음원 길이를 벗어납니다.');
    if(p && p.start===r.start&&!(typeof duet33==='function'&&duet33(p,r))){bad.add(i-1);report('시작 시간이 중복됩니다.')}
    if(p && p.end!==null && p.end>r.start)report('이전 자막과 겹칩니다.');
  });
  return {messages,bad};
}
function exportLyrics(doc,delta){
  const shift=doc.adjust+delta;
  const result=doc.meta.slice();
  doc.rows.forEach((r,i)=>{
    result.push('['+clock(Math.max(0,r.start+shift),true)+']'+shiftWords(r.text,shift));
    if(r.end!==null && (!doc.rows[i+1]||doc.rows[i+1].start>r.end)){
      result.push('['+clock(Math.max(0,r.end+shift),true)+']');
    }
  });
  return result.join('\r\n')+'\r\n';
}
function editRow(doc,index,newStart,text){
  const row=doc.rows[index],diff=newStart-row.start;
  const lines=doc.raw.split('\n');
  if(doc.sub){
    const copy={...doc,rows:doc.rows.map(r=>r===row?{...r,start:newStart,text}:r).sort((a,b)=>a.start-b.start)};
    return parseLyrics(exportLyrics(copy,0));
  }
  lines[row.src]=doc.rows.filter(r=>r.src===row.src).map(r=>{
    const val=r===row?shiftWords(text,diff):r.text;
    return '['+clock(r===row?newStart:r.start,true)+']'+val;
  }).join('\n');
  return parseLyrics(lines.join('\n'));
}
function activeIndex(rows,ms){
  let lo=0,hi=rows.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].start<=ms)lo=mid+1;else hi=mid}
  return lo-1;
}
