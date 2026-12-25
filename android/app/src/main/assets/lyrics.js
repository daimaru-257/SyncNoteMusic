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
// Keep the original file available for history and raw editing. Logical rows use
// one source line per group, with blank placeholders to retain source indices.
function pairedText(rows){
 if(rows.length<2||rows.length>3)return false;
 const values=rows.map(r=>plain(r.text).trim());
 if(values.some(t=>!t||t.includes('||')||partOf(t))||new Set(values).size!==rows.length)return false;
 const scripts=values.map(t=>/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(t)?'ko':/[\u3040-\u30ff\u3400-\u9fff]/.test(t)?'cjk':/[a-zA-Z]/.test(t)?'latin':'');
 return scripts.every(Boolean)&&new Set(scripts).size>1
}
function foldLanguages(rows,lines){
 const grouped=[];let count=0,edit=null;
 for(let i=0;i<rows.length;){
  let end=i+1;
  while(end<rows.length&&rows[end].start===rows[i].start)end++;
  const row=rows[i],n=end-i;
  if(n>=2&&n<=3){
   const group=rows.slice(i,end);
   if(group.every((r,j)=>r.src===row.src+j&&!/^\s*\[[^\]]+\]\s*\[\d+:/.test(lines[r.src]))&&pairedText(group)){
    row.parts=group.map(r=>r.text);row.text=row.parts.join('||');
    if(!edit)edit=lines.slice();
    edit[row.src]='['+clock(row.start,true)+']'+row.text;
    for(let j=1;j<n;j++)edit[row.src+j]='';
    grouped.push(row);count++;i=end;continue;
   }
  }
  for(;i<end;i++)grouped.push(rows[i]);
 }
 return {rows:grouped,groups:count,editable:edit?edit.join('\n'):null};
}
function repairLrc(raw){
 // Only repair unambiguous punctuation in timestamp prefixes. No time is invented.
 let count=0;
 const value=raw.split('\n').map(line=>{
  const match=/^\s*[［\[]\s*(\d{1,5})\s*[:：]\s*([0-5]\d)(?:\s*[.．,，:：]\s*(\d{1,3}))?\s*[］\]]/.exec(line);
  if(!match)return line;
  if(!/[［］]/.test(match[0])&&Number.isFinite(parseTime(match[0].trim().slice(1,-1))))return line;
  count++;
  return '['+match[1]+':'+match[2]+(match[3]?'.'+match[3]:'')+']'+line.slice(match[0].length);
 }).join('\n');
 return {raw:value,count}
}
function parseLyrics(source){
  if(/^\s*(?:<\?xml\b|<!DOCTYPE\b|<(?:\w+:)?tt[\s>])/i.test(source)&&typeof parseTTML==='function')return parseTTML(source);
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
    const blocks=raw.split(/(\n[ \t]*\n+)/);
    for(let index=0;index<blocks.length;index+=2){
      const part=blocks[index];if(!part.trim())continue;
      const block=part.split('\n');
      if(/^(WEBVTT|NOTE|STYLE|REGION)\b/.test(block[0]))continue;
      id++;
      const k=block.findIndex(l=>l.includes('-->'));
      const pair=(block[k]||'').trim().split(/\s*-->\s*/);
      const a=subTime(pair[0]),b=subTime((pair[1]||'').split(/\s/)[0]);
      if(!isFinite(a)||!isFinite(b)||b<=a){notes.push(id+'번째 자막의 시간을 읽을 수 없습니다.');continue}
      if(previous>a)notes.push(id+'번째 자막의 시작 시간이 이전보다 빠릅니다.');
      previous=a;
      add(a,block.slice(k+1).join(' ').replace(/<[^>]+>/g,'').trim(),index,b);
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
  const view=sub?{rows,groups:0,editable:null}:foldLanguages(rows,lines);
  const voices=new Map();
  view.rows.forEach((row,i)=>{
    const end=row.text.split('||')[0].trim().match(/<(\d+:\d+(?:[.,:]\d+)?)>$/);
    if(end&&parseTime(end[1])>row.start)row.until=parseTime(end[1]);
    const voice=partOf(row.text);
    if(!voice){voices.clear();return}
    voices.set(voice,i);
    row.others=[...voices.values()].filter(k=>k!==i&&(view.rows[k].start===row.start||(view.rows[k].until??view.rows[k].end)>row.start));
  });
  return {raw,...view,meta,notes,sub,adjust,title,artist};
}
function diagnose(doc,delta,length){
  const messages=doc.notes.slice(), bad=new Set(),details=[];
  let nextIndex=0;
  doc.rows.forEach((r,i)=>{
    const t=r.start+doc.adjust+delta,p=doc.rows[i-1];
    const report=msg=>{details.push({i,msg});bad.add(i);messages.push(clock(t,true)+'  '+msg+'  '+plain(r.text).slice(0,28))};
    if(nextIndex<=i){nextIndex=i+1;while(doc.rows[nextIndex]?.start===r.start)nextIndex++}
    const next=doc.rows[nextIndex];
    const languages=r.text.split('||');
    for(const [layer,text] of languages.entries()){
     let previousWord=-1;
     const label=layer===0?'원문':layer===languages.length-1?'번역':'발음';
     const issue=msg=>report(languages.length>1?label+' · '+msg:msg);
     for(const m of text.matchAll(wordPattern)){
      const w=parseTime(m[1]);
      if(!Number.isFinite(w)){issue('단어 시각이 잘못되었습니다.');continue}
      if(w<previousWord)issue('단어 시각이 거꾸로 나옵니다.');
      if(w<r.start)issue('단어가 줄 시작보다 앞섭니다.');
      if((r.end!==null&&w>=r.end)||((r.until!=null?w>=r.until:next&&next.start>r.start&&w>=next.start)&&text.slice(m.index+m[0].length).trim()))issue('단어가 줄의 끝을 벗어납니다.');
      if((length&&(w+doc.adjust+delta>length||w+doc.adjust+delta===length&&text.slice(m.index+m[0].length).trim()))||w+doc.adjust+delta<0)issue('단어가 재생 범위를 벗어납니다.');
      previousWord=w;
     }
    }
    if(t<0)report('0초보다 앞섭니다.');
    if(length && t>=length)report('음원 길이를 벗어납니다.');
    if(p && p.start===r.start&&!duet33(p,r)){bad.add(i-1);report('시작 시간이 중복됩니다.')}
    if(p && p.end!==null && p.end>r.start)report('이전 자막과 겹칩니다.');
  });
  return {messages,bad,details};
}
function exportLyrics(doc,delta){
  const shift=doc.adjust+delta;
  const result=doc.meta.slice();
  doc.rows.forEach((r,i)=>{
    for(const text of r.parts||[r.text])result.push('['+clock(Math.max(0,r.start+shift),true)+']'+shiftWords(text,shift));
    if(r.end!==null && (!doc.rows[i+1]||doc.rows[i+1].start>r.end)){
      result.push('['+clock(Math.max(0,r.end+shift),true)+']');
    }
  });
  return result.join('\r\n')+'\r\n';
}
function timingLines(parsed){
  if(parsed.sub)return parsed.rows.map(r=>plain(r.text));
  const lines=[];
  for(const raw of (parsed.editable??parsed.raw).split('\n')){
    let line=raw.trim();
    if(!line||/^\[[a-zA-Z][\w-]*\s*:.*\]$/.test(line))continue;
    let count=0;
    for(;;){
      const m=/^\[([^\]]+)\]\s*/.exec(line);
      if(!m||!Number.isFinite(parseTime(m[1])))break;
      count++;line=line.slice(m[0].length);
    }
    for(let n=0;n<Math.max(1,count);n++)lines.push(plain(line));
  }
  return lines;
}
function cueTime(ms,separator){
  return pad(Math.floor(ms/3600000))+':'+pad(Math.floor(ms/60000)%60)+':'+pad(Math.floor(ms/1000)%60)+separator+String(ms%1000).padStart(3,'0');
}
function applyTaps(parsed,lines,stamps){
  if(!parsed.sub)return [...parsed.meta,...lines.map((l,i)=>'['+clock(stamps[i],true)+']'+l)].join('\n');
  const blocks=parsed.raw.split(/(\n[ \t]*\n+)/);
  parsed.rows.forEach((row,i)=>{
    const block=blocks[row.src].split('\n'),k=block.findIndex(l=>l.includes('-->'));
    const start=stamps[i],end=Math.min(start+row.end-row.start,stamps[i+1]??Infinity);
    const sep=block[k].split('-->')[0].includes(',')?',':'.';
    block[k]=block[k].replace(/^(\s*)[\d:.,]+(\s*-->\s*)[\d:.,]+/,(_,ws,arrow)=>ws+cueTime(start,sep)+arrow+cueTime(end,sep));
    blocks[row.src]=block.join('\n');
  });
  return blocks.join('');
}
function editRow(doc,index,newStart,text){
  const row=doc.rows[index],diff=newStart-row.start;
  const lines=(doc.editable??doc.raw).split('\n');
  if(doc.sub){
    if(newStart>=row.end||newStart<0)throw Error('시작 시각은 자막 종료 시각보다 앞서야 합니다.');
    if(index&&doc.rows[index-1].end>newStart&&newStart!==row.start)throw Error('이전 자막의 종료 시각을 확인해 주세요.');
    const blocks=doc.raw.split(/(\n[ \t]*\n+)/),block=blocks[row.src].split('\n');
    const k=block.findIndex(l=>l.includes('-->'));
    if(k<0)throw Error('자막의 시간 정보를 찾을 수 없습니다.');
    if(newStart!==row.start){
      const sep=block[k].split('-->')[0].includes(',')?',':'.';
      block[k]=block[k].replace(/^(\s*)\S+/,(_,ws)=>ws+cueTime(newStart,sep));
    }
    if(text!==row.text){
      if(!text.trim()||/\n\s*\n/.test(text))throw Error('자막 본문에 빈 줄을 넣을 수 없습니다.');
      block.splice(k+1,block.length-k-1,text);
    }
    blocks[row.src]=block.join('\n');
    return parseLyrics(blocks.join(''));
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
const duetTag=/^\s*(AB|A|B)\s*[:：]\s*/i;
const partOf=s=>(s.match(duetTag)?.[1]||'').toUpperCase();
function duet33(left,right){
 const a=partOf(left.text),b=partOf(right.text);
 return left.start===right.start&&!!a&&!!b&&a!==b;
}
function followingRow(d,i){
 let n=i+1;
 while(n<d.rows.length&&d.rows[n].start===d.rows[i].start)n++;
 return d.rows[n];
}
function lyricInterval(d,first,last,delta,length){
 const a=d.rows[first],b=d.rows[last];if(!a||!b||first>last)throw Error('시작 줄과 끝 줄을 확인하세요.');
 const shift=d.adjust+delta;
 const start=Math.max(0,a.start+shift);
 const after=followingRow(d,last);
 const end=Math.min(length||Infinity,b.until!=null?b.until+shift:b.end!==null?b.end+shift:after?after.start+shift:length||b.start+shift+4000);
 if(end-start<300)throw Error('0.3초 이상인 구간을 선택하세요.');
 return {a:start,b:end};
}
function subtitles(d,delta,length,format){
 const vtt=format==='vtt',sep=vtt?'.':',',shift=d.adjust+delta;
 const cues=[];
 for(let i=0;i<d.rows.length;i++){
  const r=d.rows[i],start=Math.max(0,r.start+shift);
  let text=plain(r.text).split('||').map(s=>s.trim()).filter(Boolean).join('\n');
  if(!text)continue;
  let next=i+1;
  while(next<d.rows.length&&d.rows[next].start===r.start)next++;
  const end=Math.min(length||Infinity,r.until!=null?r.until+shift:r.end!==null?r.end+shift:d.rows[next]?d.rows[next].start+shift:start+4000);
  if(end<=start)continue;
  if(vtt)text=text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  cues.push((vtt?'':(cues.length+1)+'\n')+cueTime(start,sep)+' --> '+cueTime(end,sep)+'\n'+text);
 }
 if(!cues.length)throw Error('내보낼 수 있는 자막이 없습니다.');
 return ((vtt?'WEBVTT\n\n':'')+cues.join('\n\n')+'\n\n').replace(/\n/g,'\r\n');
}
function wordUnits(r){
 const text=plain(r.text.replace(duetTag,'').split('||')[0]).trim(),parts=text.match(/\S+\s*/gu)||[];
 return parts.length===1?Array.from(text):parts;
}
function tagWords(d,index,stamps,delta,length){
 const r=d.rows[index],parts=wordUnits(r),shift=d.adjust+delta;
 if(d.sub)throw Error('단어 시간은 LRC 가사에서 지원합니다.');
 if(!parts.length||stamps.length!==parts.length)throw Error('각 단어의 시간을 찍어 주세요.');
 const limit=Math.min(length||Infinity,(r.until??followingRow(d,index)?.start??Infinity)+shift);
 const tagged=parts.map((text,i)=>{
  const t=stamps[i];
  if(!Number.isInteger(t)||t<r.start+shift||t>=limit||i&&t<=stamps[i-1])throw Error('줄 범위 안에서 단어를 순서대로 찍어 주세요.');
  return '<'+clock(t-shift,true)+'>'+text;
 }).join('');
 const suffix=r.text.includes('||')?r.text.slice(r.text.indexOf('||')):'';
 return editRow(d,index,r.start,(r.text.match(duetTag)?.[0]||'')+tagged+(r.until?'<'+clock(r.until,true)+'>':'')+suffix).raw;
}
function dragLimits(d,i,delta,length){
 const r=d.rows[i],shift=d.adjust+delta,voice=partOf(r.text);
 let a=i-1,b=i+1;
 if(voice&&!d.sub){
  while(a>=0&&partOf(d.rows[a].text)&&partOf(d.rows[a].text)!==voice)a--;
  while(b<d.rows.length&&partOf(d.rows[b].text)&&partOf(d.rows[b].text)!==voice)b++;
 }
 const prev=d.rows[a],next=d.rows[b];
 let lo=Math.max(0,shift,(prev?(prev.end??prev.start+1)+shift:0));
 let hi=Math.min((length||Infinity)-1,(r.end??next?.start??Infinity)+shift-1);
 if(!d.sub){
  const lastWord=(text)=>Math.max(-1,...Array.from(text.matchAll(wordPattern),m=>parseTime(m[1])).filter(Number.isFinite));
  if(prev)lo=Math.max(lo,lastWord(prev.text)+shift+(prev.until?0:1));
  if(r.until)hi++;
  hi-=Math.max(0,lastWord(r.text)-r.start);
 }
 return [lo,hi];
}

