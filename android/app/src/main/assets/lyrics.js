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
// A globally shifted edit can display a negative time. Source tags stay unsigned.
function editTime(value){
 const s=value.trim();
 return s.startsWith('-')?-parseTime(s.slice(1)):parseTime(s);
}
const wordPattern=/<(\d{1,5}:\d{1,2}(?:[.,:]\d{1,3})?)>/g;
// LRC has no standard escape for literal word times. A word joiner inside
// the opening bracket keeps other LRC readers from interpreting a cue as a tag.
const protectPrefix=s=>s.replace(/^(\s*)\[([^\]\n]+)\]/,(m,ws,t)=>Number.isFinite(parseTime(t))?ws+'[\u2060'+t+']':m);
const protectTimes=s=>protectPrefix(s.replace(wordPattern,'<\u2060$1>'));
const showTimes=s=>s.replace(/<\u2060(?=\d{1,5}:\d{1,2}(?:[.,:]\d{1,3})?>)/g,'<').replace(/\[\u2060(?=\s*\d+:)/g,'[');
const plain=s=>showTimes(s.replace(wordPattern,(m,t)=>isFinite(parseTime(t))?'':m));
// A decoded subtitle cue is literal text, not enhanced LRC word markup.
const rowText=r=>r.end!=null?r.text:plain(r.text);
const shiftWords=(s,ms)=>s.replace(wordPattern,(m,t)=>isFinite(parseTime(t))?'<'+clock(Math.max(0,parseTime(t)+ms),true)+'>':m);
// Keep the original file available for history and raw editing. Logical rows use
// one source line per group, with blank placeholders to retain source indices.
function endMarker(text,start){
 const match=text.split('||',1)[0].trimEnd().match(/<(\d+:\d+(?:[.,:]\d+)?)>$/);
 return match&&parseTime(match[1])>start?match[0]:'';
}
function markerTime(text,start){
 const tag=endMarker(text,start);
 return tag?parseTime(tag.slice(1,-1)):null;
}
function withoutSharedEnd(text,start,until){
 const tag=endMarker(text,start);
 return tag&&parseTime(tag.slice(1,-1))===until?text.trimEnd().slice(0,-tag.length).trimEnd():text;
}
function pairedText(rows){
 if(rows.length<2||rows.length>3)return false;
 // Independent cues at the same time can have different ends.
 if(new Set(rows.map(r=>markerTime(r.text,r.start))).size>1)return false;
 const values=rows.map(r=>plain(r.text).trim().normalize('NFC'));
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
// Decode only once, after removing actual cue markup. Escaped angle brackets
// are literal text, and must never be fed back through an HTML parser.
const vttSymbols={amp:'&',lt:'<',gt:'>',nbsp:'\u00a0',lrm:'\u200e',rlm:'\u200f',quot:'"',apos:"'"};
const decodeCue=s=>s.replace(/&(amp|lt|gt|nbsp|lrm|rlm|quot|apos);/g,(_,key)=>vttSymbols[key]);
const encodeCue=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const srtMarkup=/<\/?(?:b|i|u|s|strike|font)(?:[ \t]+[^>\r\n]*)?>/gi;
const vttMarkup=/<(?:\/?(?:b|i|u|c|ruby|rt|v|lang)(?:\.[^ \t>\r\n]+)*(?:[ \t]+[^>\r\n]*)?|(?:\d+:)?\d\d:\d\d\.\d{3})>/gi;
// Empty physical lines end subtitle cues. Reserve a word joiner on a
// layer of its own so that an omitted reading or translation keeps its slot.
const emptyCueLayer='\u2060';
function encodeSubtitle(s,vtt){
 if(vtt)return encodeCue(s);
 return s.replace(/&(?=(?:amp|lt|gt|nbsp|lrm|rlm|quot|apos);)/g,'&amp;')
         .replace(srtMarkup,tag=>tag.replace(/</g,'&lt;').replace(/>/g,'&gt;'))
         .replace(/^(\s*[\d:.,]+\s*--)>(?=\s*[\d:.,]+)/,'$1&gt;');
}
// Both new text and in-place edits use the same physical lines. A blank
// layer must never end the cue or promote another language into its slot.
function subtitleLines(encoded,vtt){
 const markup=vtt?vttMarkup:srtMarkup;
 const lines=encoded.map(s=>{
  const visible=decodeCue(s.replace(markup,'')).trim();
  return !visible||visible===emptyCueLayer?emptyCueLayer:s;
 });
 return lines.some(s=>s!==emptyCueLayer)?lines.join('\n'):'';
}
function subtitleBody(text,vtt,reading=false){
 const lines=text.split(/\|\||\r?\n/).map(s=>encodeSubtitle(s.trim(),vtt));
 if(reading&&lines.length===2)lines.push('');
 return subtitleLines(lines,vtt);
}
function cueBody(body,vtt){
  const stripped=body.replace(vtt?vttMarkup:srtMarkup,'').trim();
  return decodeCue(stripped).split('\n').map(s=>s.trim()===emptyCueLayer?'':s).join('||');
}
function parseLyrics(source){
  if(/^\s*(?:<\?xml\b|<!DOCTYPE\b|<(?:\w+:)?tt[\s>])/i.test(source)&&typeof parseTTML==='function')return parseTTML(source);
  const raw=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const rows=[],notes=[],noteKeys=new Map(),meta=[],cueSources=[],skippedCues=[],lines=raw.split('\n');
  const vtt=/^\s*WEBVTT\b/.test(raw);
  const sub=vtt||/^\s*\d+:\d+[:.,\d]*\s*-->/m.test(raw);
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
      id++;cueSources.push(index);
      const k=block.findIndex(l=>l.includes('-->'));
      const pair=(block[k]||'').trim().split(/\s*-->\s*/);
      const a=subTime(pair[0]),b=subTime((pair[1]||'').split(/\s/)[0]);
      const problem=message=>{
       const note=id+message;
       notes.push(note);
       // Keep a malformed cue identifiable if a different cue is inserted.
       const identity=k<0?part:block.slice(0,k+1).join('\n');
       noteKeys.set(note,JSON.stringify([message,identity,previous>a?previous:null]));
      };
      if(!isFinite(a)||!isFinite(b)||b<=a){skippedCues.push(id);problem('번째 자막의 시간을 읽을 수 없습니다.');continue}
      // Another cue timing line inside the body means the separator was lost.
      // A literal arrow or a multiline caption alone is not a cue boundary.
      if(block.slice(k+1).some(line=>{
       const m=/^\s*([\d:.,]+)\s*-->\s*([\d:.,]+)(?:\s+.*)?$/.exec(line);
       return m&&Number.isFinite(subTime(m[1]))&&Number.isFinite(subTime(m[2]));
      }))problem('번째 자막 안에 시간표가 두 개 있습니다. 다음 자막 앞에 빈 줄을 넣어 주세요.');
      if(previous>a)problem('번째 자막의 시작 시간이 이전보다 빠릅니다.');
      previous=a;
      add(a,cueBody(block.slice(k+1).join('\n'),vtt),index,b);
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
  let latestEnd=0;
  view.rows.forEach((row,i)=>{
    if(sub){
      // Prefix maximum lets playback find older overlapping cues after a seek.
      row.latestEnd=latestEnd=Math.max(latestEnd,row.end);
      return;
    }
    const end=endMarker(row.text,row.start);
    if(end)row.until=parseTime(end.slice(1,-1));
    latestEnd=Math.max(latestEnd,row.until??0);
    if(latestEnd>row.start)row.latestEnd=latestEnd;
    const voice=partOf(row.text);
    if(!voice){voices.clear();return}
    voices.set(voice,i);
    row.others=[...voices.values()].filter(k=>k!==i&&(view.rows[k].start===row.start||(view.rows[k].until??view.rows[k].end)>row.start));
  });
  return {raw,...view,meta,notes,noteKeys,cueSources,skippedCues,sub,vtt,adjust,title,artist};
}
// A timestamp ends the preceding span and anchors the next one. Empty
// spans mark gaps. A visible word must have positive duration.
function timedSpans(text,start,stop,issue,emit=null,limit=Infinity,shift=0){
 let from=start,pos=0;
 const span=(chunk,to)=>{
  if(!chunk)return;
  if(to===from&&chunk.trim())issue('단어의 표시 시간이 0입니다.');
  if(emit&&(to>from||to===from&&!chunk.trim()))emit(chunk,from,to);
 };
 for(const m of text.matchAll(wordPattern)){
  const w=parseTime(m[1]);
  if(!Number.isFinite(w)){issue('단어 시각이 잘못되었습니다.');continue}
  if(w<start)issue('단어가 줄 시작보다 앞섭니다.');
  else if(w<from)issue('단어 시각이 거꾸로 나옵니다.');
  if(w+shift<0||w>limit)issue('단어가 재생 범위를 벗어납니다.',true);
  else if(w>stop)issue('단어가 줄의 끝을 벗어납니다.');
  span(text.slice(pos,m.index),w);
  pos=m.index+m[0].length;from=w;
 }
 span(text.slice(pos),Math.min(limit,stop));
}
function exceedsTrack(r,sub,start,limit){
 return start>limit||start===limit&&(sub||!!r.text.trim());
}
function diagnose(doc,delta,length,{editing=false,reading=false}={}){
 const messages=doc.notes.slice(),bad=new Set(),details=[];
 const shift=doc.adjust+delta,limit=length?length-shift:Infinity;
 const voices=new Map(),ends=new Map();
 let nextIndex=0;
 doc.rows.forEach((r,i)=>{
  const t=r.start+shift,p=doc.rows[i-1],voice=partOf(r.text);
  const report=(msg,absolute=false,kind='time')=>{
   details.push({i,msg,absolute,kind});bad.add(i);
   messages.push(clock(t,true)+'  '+msg+'  '+rowText(r).slice(0,28));
  };
  if(nextIndex<=i){
   voices.clear();nextIndex=i+1;
   while(doc.rows[nextIndex]?.start===r.start)nextIndex++;
  }
  const boundary=r.until??r.end??doc.rows[nextIndex]?.start??Infinity;
  if(!doc.sub){
   const parts=r.text.replace(duetTag,'').split('||');
   parts.forEach((text,k)=>{
    const label=k===0?'원문':k===parts.length-1&&!(reading&&parts.length===2)?'번역':'발음';
    const issue=(msg,absolute=false)=>report(parts.length>1?label+' · '+msg:msg,absolute,'word');
    if(!text.includes('<'))return;
    timedSpans(text,r.start,boundary,issue,null,limit,shift);
   });
  }
  if(!editing&&t<0)report('0초보다 앞섭니다.');
  // The empty LRC marker at the exact duration clears the last subtitle.
  if(length&&exceedsTrack(r,doc.sub,t,length))report('음원 길이를 벗어납니다.',true);
  if(r.end!=null&&r.end>limit)report('자막 종료 시각이 음원 길이를 벗어납니다.',true);
  const conflict=voices.get(voice)??voices.get('')??(!voice&&i&&p.start===r.start?i-1:null);
  if(conflict!=null){bad.add(conflict);report('시작 시간이 중복됩니다.',false,'duplicate')}
  voices.set(voice,i);
  // Both hand edits and structured edits can change the effective singer.
  const prior=ends.get(voice)??-1;
  if(prior>r.start)report('이전 자막과 겹칩니다.',false,'overlap');
  ends.set(voice,Math.max(prior,r.until??r.end??-1));
 });
 return {messages,bad,details};
}
// All export actions use the same diagnostics as editor preview and commit.
// Plain line formats can keep a source warning. TTML needs real time spans.
function exportCheck(d,offset,length,format,reading=false){
 const result=diagnose(d,offset,length,{reading});
 const issue=result.details.find(x=>x.kind==='time'||x.kind==='word');
 if(format==='ttml'&&issue)throw Error((issue.i+1)+'번째 줄 · '+issue.msg);
 return result;
}
function checkEditOverlaps(before,next){
 // For a retime, preserve the identities of both cues in each overlapping pair.
 if(before.rows.length===next.rows.length&&next.rows.every((r,i)=>partOf(r.text)===partOf(before.rows[i].text))){
  checkCueMoves(before.rows,(_,i)=>{
   const r=next.rows[i];return {start:r.start,end:r.until??r.end};
  });
  return;
 }
 // After insertions, deletions or singer changes only intact time ranges
 // may continue to overlap. A previous overlap cannot mask a third singer.
 const key=r=>[partOf(r.text),r.start,r.until??r.end].join('/');
 const counts=new Map(),ends=new Map(),changed=new Map();
 for(const r of before.rows){const k=key(r);counts.set(k,(counts.get(k)||0)+1)}
 next.rows.forEach((r,i)=>{
  const k=key(r),voice=partOf(r.text),kept=counts.get(k)>0;
  if(kept)counts.set(k,counts.get(k)-1);
  if((kept?changed:ends).get(voice)>r.start)throw Error((i+1)+'번째 줄이 같은 화자의 앞줄과 겹칩니다.');
  const end=r.until??r.end??-1;
  ends.set(voice,Math.max(end,ends.get(voice)??-1));
  if(!kept)changed.set(voice,Math.max(end,changed.get(voice)??-1));
 });
}
function validateLyricEdit(before,previousOffset,raw,offset,length,policy={}){
 const next=parseLyrics(raw);
 if(!Number.isSafeInteger(offset))throw Error('보정값을 확인하세요.');
 // Restores must reproduce the original, even a partially malformed import.
 if(policy.restore)return next;
 if(policy.converted&&before.skippedCues?.length)throw Error('시간 오류가 있는 자막을 먼저 수정하세요.');
 if(!next.rows.length)throw Error('적용할 시간 가사가 없습니다.');
 if(policy.expected!=null&&next.rows.length!==policy.expected)
  throw Error('예상한 가사 줄 수와 다릅니다. 시간 태그를 확인하세요.');
 if(policy.converted&&next.rows.reduce((sum,r)=>sum+(r.parts?.length||1),0)!==before.rows.length)
  throw Error('변환 과정에서 자막 수가 달라졌습니다.');
 if(policy.taps!=null&&timingLines(next).length!==policy.taps)
  throw Error('시간을 찍은 줄 수와 적용 결과가 다릅니다.');
 // Compare timing defects by cue and markers. Text-only edits to a bad imported
 // row must not prevent repairs to another row or conceal a new error.
 const faults=(d,shift)=>{
  const issues=d.notes.map(note=>({key:'source '+(d.noteKeys?.get(note)??note),message:note}));
  const fingerprints=new Map();
  let checkPairs=false;
  for(const {i,msg,absolute,kind} of diagnose(d,shift,length,{editing:true}).details){
   if(kind==='overlap'){checkPairs=true;continue}
   const row=d.rows[i];
   if(!fingerprints.has(i)){
    const times=d.sub?[]:row.text.split('||').map(layer=>Array.from(layer.matchAll(wordPattern),m=>m[1]));
    fingerprints.set(i,JSON.stringify([row.start,row.end,row.until,partOf(row.text),times]));
   }
   const key=fingerprints.get(i)+'|'+(absolute?d.adjust+shift:'')+'|'+msg;
   issues.push({key,message:(i+1)+'번째 줄 · '+msg});
  }
  if(checkPairs&&d===next)checkEditOverlaps(before,next);
  return issues;
 };
 const issues=faults(next,offset);
 if(issues.length){
  const retained=new Map();
  for(const item of faults(before,previousOffset))retained.set(item.key,(retained.get(item.key)||0)+1);
  for(const item of issues){
   const n=retained.get(item.key)||0;
   if(!n)throw Error(item.message);
   retained.set(item.key,n-1);
  }
 }
 return next;
}
// One line per cue keeps source indices stable when the editor changes format.
function subtitleLine(row,shift){
 const parts=protectTimes(row.text).split('||');
 parts[0]+='<'+clock(Math.max(0,row.end+shift),true)+'>';
 return '['+clock(Math.max(0,row.start+shift),true)+']'+parts.join('||');
}
function editableSubtitles(d){
 return d.rows.map(r=>subtitleLine(r,0)).join('\n');
}
function exportLyrics(doc,delta){
  const shift=doc.adjust+delta;
  const result=doc.meta.slice();
  doc.rows.forEach((r,i)=>{
    if(doc.sub){
      result.push(subtitleLine(r,shift));
      // A blank timestamp would suppress any earlier cue still on screen.
      const end=r.latestEnd??r.end;
      if(!doc.rows[i+1]||doc.rows[i+1].start>end)
        result.push('['+clock(Math.max(0,end+shift),true)+']');
    }else for(const text of r.parts||[r.text])result.push('['+clock(Math.max(0,r.start+shift),true)+']'+shiftWords(text,shift));
  });
  return result.join('\r\n')+'\r\n';
}
// Keep the raw timed body alongside the display text, including escaped literals.
function tapSources(parsed,legacy=false){
  const lines=[];
  for(const raw of (parsed.editable??parsed.raw).split('\n')){
    let line=raw.trim();
    if(!line||/^\[[a-zA-Z][\w-]*\s*:.*\]$/.test(line))continue;
    const starts=[];
    for(;;){
      const m=/^\[([^\]]+)\]\s*/.exec(line);
      if(!m||!Number.isFinite(parseTime(m[1])))break;
      starts.push(parseTime(m[1]));line=line.slice(m[0].length);
    }
    if(!starts.length)starts.push(null);
    for(const start of starts)lines.push({start,body:line});
  }
  if(legacy)return lines; // Older drafts counted silent markers in source order.
  // Only reorder fully timed documents. Keep the user's placement of untimed lines.
  if(lines.every(r=>r.start!=null))lines.sort((a,b)=>a.start-b.start);
  const cues=[];
  for(const line of lines){
    if(!line.body&&line.start!=null){
      // An empty cue clears the previous lyric. It is not another line to sing.
      const prev=cues[cues.length-1];
      if(prev&&prev.start!=null&&line.start>prev.start&&prev.clear==null)prev.clear=line.start;
    }else cues.push(line);
  }
  return cues;
}
function timingLines(parsed){
 return parsed.sub?parsed.rows.map(rowText):tapSources(parsed).map(r=>plain(r.body));
}
function cueTime(ms,separator){
  return pad(Math.floor(ms/3600000))+':'+pad(Math.floor(ms/60000)%60)+':'+pad(Math.floor(ms/1000)%60)+separator+String(ms%1000).padStart(3,'0');
}
// Keep existing overlaps, but compress a formerly separate cue when its
// new neighbour starts sooner. Every language shares the same time scale.
function retimeLrc(source,next,start,nextStart){
  const {body,start:old,clear}=source;
  const tag=endMarker(body,old),end=tag?parseTime(tag.slice(1,-1)):(clear??next?.start);
  // Preserve order when fractional milliseconds would round onto a neighbour.
  const clip=end>old&&next?.start!=null&&end<=next.start&&start+end-old>nextStart;
  const scaled=new Map();
  if(clip){
   const points=[...new Set(Array.from(body.matchAll(wordPattern),m=>parseTime(m[1]))
    .filter(t=>t>old&&t<end))].sort((a,b)=>a-b);
   if(points.length>=nextStart-start)throw Error('단어 시각을 구분할 수 있도록 두 줄의 간격을 늘려 주세요.');
   let last=start;
   points.forEach((t,i)=>{
    const target=start+Math.floor((t-old)*(nextStart-start)/(end-old));
    last=clamp(target,last+1,nextStart-(points.length-i));scaled.set(t,last);
   });
   scaled.set(end,nextStart);
  }
  const move=t=>scaled.get(t)??Math.max(0,t-old+start);
  const text=body.replace(wordPattern,(m,t)=>Number.isFinite(parseTime(t))?'<'+clock(move(parseTime(t)),true)+'>':m);
  const until=clear==null?null:move(clear);
  return text+(until!=null&&(nextStart==null||until<nextStart)?'\n['+clock(until,true)+']':'');
}
// Compare by original cue identity, before re-sorting the edited file.
// For each voice, sweep original ends in order. Only cues that previously
// ended at or before this start can create a new overlap here.
function checkCueMoves(rows,move){
 const groups=new Map();
 rows.forEach((row,i)=>{
  if(row.start==null)return;
  const voice=partOf(row.text),oldEnd=row.until??row.end;
  const change=move(row,i),start=change?change.start:row.start,end=change?change.end:oldEnd;
  if(!groups.has(voice))groups.set(voice,[]);
  groups.get(voice).push({i,old:row.start,stop:oldEnd??row.start,start,end});
 });
 for(const group of groups.values()){
  const ends=group.filter(x=>x.end!=null).sort((a,b)=>a.stop-b.stop);
  let j=0,latest=-Infinity,prev=null;
  for(const cue of group){
   while(j<ends.length&&ends[j].stop<=cue.old&&ends[j].i<cue.i){
    latest=Math.max(latest,ends[j++].end);
   }
   if(latest>cue.start||prev&&prev.old<cue.old&&prev.start>=cue.start)
    throw Error((cue.i+1)+'번째 줄과 앞줄의 시간이 겹치거나 순서가 바뀝니다.');
   prev=cue;
  }
 }
}
function checkRowMove(d,i,start,text){
 const row=d.rows[i],end=row.end??markerTime(text,start);
 if(start!==row.start||end!==(row.until??row.end??null))
  checkCueMoves(d.rows,(r,n)=>n===i?{start,end}:null);
}
function applyTaps(parsed,lines,stamps){
  if(!parsed.sub){
    const sources=tapSources(parsed);
    const moves=[];
    const raw=[...parsed.meta,...lines.map((line,i)=>{
      const source=sources[i];
      const body=source&&source.start!=null&&plain(source.body)===line?
        retimeLrc(source,sources[i+1],stamps[i],stamps[i+1]):protectTimes(line);
      moves.push({start:stamps[i],end:markerTime(body.split('\n')[0],stamps[i])});
      return '['+clock(stamps[i],true)+']'+body;
    })].join('\n');
    const original=sources.map(r=>({start:r.start,text:r.body,until:markerTime(r.body,r.start)}));
    checkCueMoves(original,(_,i)=>moves[i]);
    return raw;
  }
  const moves=[],blocks=parsed.raw.split(/(\n[ \t]*\n+)/);
  parsed.rows.forEach((row,i)=>{
    const block=blocks[row.src].split('\n'),k=block.findIndex(l=>l.includes('-->'));
    // Retain intentional overlaps, but don't create one between separate cues.
    const next=parsed.rows[i+1],start=stamps[i],duration=row.end-row.start;
    const end=next&&next.start>=row.end?Math.min(start+duration,stamps[i+1]):start+duration;
    moves.push({start,end});
    const sep=block[k].split('-->')[0].includes(',')?',':'.';
    block[k]=block[k].replace(/^(\s*)[\d:.,]+(\s*-->\s*)[\d:.,]+/,(_,ws,arrow)=>ws+cueTime(start,sep)+arrow+cueTime(end,sep));
    blocks[row.src]=block.join('\n');
  });
  checkCueMoves(parsed.rows,(_,i)=>moves[i]);
  return blocks.join('');
}
function rewriteLines(parsed,changes){
 const lines=(parsed.editable??parsed.raw).split('\n');
 const changed=new Map([...changes.keys()].map(i=>[parsed.rows[i].src,[]]));
 parsed.rows.forEach((r,i)=>{
  const out=changed.get(r.src);if(!out)return;
  for(const v of changes.get(i)||[r])out.push('['+clock(v.start,true)+']'+protectPrefix(v.text.trim()));
 });
 for(const [src,out] of changed)lines[src]=out.join('\n');
 // Splitting a long voice or expanding repeated timestamps can put a
 // newly generated row beyond a later source line. Keep metadata in place.
 const result=lines.join('\n').split('\n'),slots=[],timed=[];
 let unsorted=false;
 result.forEach((line,i)=>{
  const tag=line.match(/^\s*\[([^\]]+)\]/),at=tag?parseTime(tag[1]):NaN;
  if(!Number.isFinite(at))return;
  if(timed.length&&at<timed[timed.length-1].at)unsorted=true;
  slots.push(i);timed.push({at,line});
 });
 if(unsorted)timed.sort((a,b)=>a.at-b.at).forEach((item,i)=>result[slots[i]]=item.line);
 return result.join('\n');
}
function editRow(doc,index,newStart,text){
  const row=doc.rows[index],diff=newStart-row.start;
  if(doc.sub){
    if(newStart>=row.end||newStart<0)throw Error('시작 시각은 자막 종료 시각보다 앞서야 합니다.');
    checkRowMove(doc,index,newStart,text);
    const blocks=doc.raw.split(/(\n[ \t]*\n+)/),block=blocks[row.src].split('\n');
    const k=block.findIndex(l=>l.includes('-->'));
    if(k<0)throw Error('자막의 시간 정보를 찾을 수 없습니다.');
    if(newStart!==row.start){
      const sep=block[k].split('-->')[0].includes(',')?',':'.';
      block[k]=block[k].replace(/^(\s*)[\d:.,]+(?=\s*-->)/,(_,ws)=>ws+cueTime(newStart,sep));
    }
    if(text!==row.text){
      const body=subtitleBody(text,doc.vtt);
      if(!body.trim()||/^\s*\n|\n\s*\n|\n\s*$/.test(body))throw Error('자막 본문에 빈 줄을 넣을 수 없습니다.');
      block.splice(k+1,block.length-k-1,body);
    }
    blocks[row.src]=block.join('\n');
    const updated=parseLyrics(blocks.join(''));
    const cue=updated.rows.find(r=>r.src===row.src);
    if(updated.rows.length!==doc.rows.length||cue?.start!==newStart||cue.end!==row.end)
      throw Error('자막 줄 수나 시간이 달라져 적용하지 않았습니다.');
    return updated;
  }
  const shifted=protectPrefix(shiftWords(text,diff));
  checkRowMove(doc,index,newStart,shifted);
  return parseLyrics(rewriteLines(doc,new Map([[index,[{start:newStart,text:shifted}]]])));
}
function activeIndex(rows,ms){
  let lo=0,hi=rows.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].start<=ms)lo=mid+1;else hi=mid}
  return lo-1;
}
const duetTag=/^\s*(AB|A|B)\s*[:：]\s*/i;
const partOf=s=>(s.match(duetTag)?.[1]||'').toUpperCase();
function followingRow(d,i){
 let n=i+1;
 while(n<d.rows.length&&d.rows[n].start===d.rows[i].start)n++;
 return d.rows[n];
}
function lyricInterval(d,first,last,delta,length){
 const a=d.rows[first],b=d.rows[last];if(!a||!b||first>last)throw Error('시작 줄과 끝 줄을 확인하세요.');
 const shift=d.adjust+delta;
 const start=Math.max(0,a.start+shift);
 let end=0;
 // Scan backwards so each implicit end uses the next distinct start, even for duets.
 let next=followingRow(d,last)?.start;
 for(let i=last;i>=first;i--){
  const r=d.rows[i];
  if(i<last&&r.start!==d.rows[i+1].start)next=d.rows[i+1].start;
  const stop=r.until??r.end??next;
  end=Math.max(end,stop==null?(length||implicitEnd(r,4000)+shift):stop+shift);
 }
 if(length)end=Math.min(length,end);
 if(end-start<300)throw Error('0.3초 이상인 구간을 선택하세요.');
 return {a:start,b:end};
}
// Without a following cue, keep a full display interval after the last
// timed word, including readings and translations. Explicit ends win.
function implicitEnd(r,interval){
 let last=r.start;
 for(const m of r.text.matchAll(wordPattern)){
  const time=parseTime(m[1]);if(Number.isFinite(time))last=Math.max(last,time);
 }
 return last+interval;
}
function subtitles(d,delta,length,format,loss={},reading=false){
 loss.omitted=0;loss.trimmed=0;
 const vtt=format==='vtt',sep=vtt?'.':',',shift=d.adjust+delta;
 const cues=[];
 for(let i=0;i<d.rows.length;i++){
  const r=d.rows[i],start=Math.max(0,r.start+shift);
  const text=subtitleBody(rowText(r),vtt,reading);
  if(!text)continue;
  let next=i+1;
  while(next<d.rows.length&&d.rows[next].start===r.start)next++;
  const stop=r.until??r.end??d.rows[next]?.start;
  const target=(stop??implicitEnd(r,4000))+shift,end=Math.min(length||Infinity,target);
  if(end<=start){loss.omitted++;continue}
  if(start!==r.start+shift||stop!=null&&end!==target||stop==null&&end<=target-4000)loss.trimmed++;
  cues.push((vtt?'':(cues.length+1)+'\n')+cueTime(start,sep)+' --> '+cueTime(end,sep)+'\n'+text);
 }
 if(!cues.length)throw Error('내보낼 수 있는 자막이 없습니다.');
 return ((vtt?'WEBVTT\n\n':'')+cues.join('\n\n')+'\n\n').replace(/\n/g,'\r\n');
}
const lyricSegmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ko',{granularity:'grapheme'}):null;
function lyricUnits(text,segmenter=lyricSegmenter){
 if(segmenter)return Array.from(segmenter.segment(text),x=>x.segment);
 // Older WebViews. Keep the source spelling and the UTF-16 offsets intact.
 const units=[];
 for(const c of text){
  const prev=units[units.length-1]||'';
  if(prev&&(/^[\p{M}\u200d\u{1f3fb}-\u{1f3ff}]$/u.test(c)||prev.endsWith('\u200d')||
     (prev+c).normalize('NFC').length<prev.normalize('NFC').length+c.length))units[units.length-1]+=c;
  else units.push(c);
 }
 return units;
}
function wordUnits(r){
 const text=plain(r.text.replace(duetTag,'').split('||')[0]).trim(),parts=text.match(/\S+\s*/gu)||[];
 return parts.length===1?lyricUnits(text):parts;
}
function wordLimit(d,index,delta,length){
 const boundary=d.rows[index].until??followingRow(d,index)?.start??Infinity;
 return Math.min(length||Infinity,boundary+d.adjust+delta);
}
function tagWords(d,index,stamps,delta,length){
 const r=d.rows[index],parts=wordUnits(r),shift=d.adjust+delta;
 if(d.sub)throw Error('단어 시간은 LRC 가사에서 지원합니다.');
 if(!parts.length||stamps.length!==parts.length)throw Error('각 단어의 시간을 찍어 주세요.');
 const limit=wordLimit(d,index,delta,length);
 const tagged=parts.map((text,i)=>{
  const t=stamps[i];
  if(!Number.isInteger(t)||t<r.start+shift||t>=limit||i&&t<=stamps[i-1])throw Error('줄 범위 안에서 단어를 순서대로 찍어 주세요.');
  return '<'+clock(t-shift,true)+'>'+protectTimes(text);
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
 // A nearer, shorter cue must not hide a longer earlier boundary.
 for(let k=i-1;k>=0;k--){
  const prior=d.rows[k],stop=prior.until??prior.end;
  if(stop!=null&&stop<=r.start&&partOf(prior.text)===voice)lo=Math.max(lo,stop+shift);
 }
 return [lo,hi];
}

