// All studio times are absolute integer milliseconds. Never apply device latency here.
function bounded33(rows,first,last,a,b,len){
 const x=rows[first]?.start,y=rows[last]?.start;
 if(!(x<y&&first<last))throw Error('서로 다른 시각의 두 줄을 선택하세요.');
 if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||a>=b||b>=len)throw Error('음원 안에서 끝 기준점을 첫 기준점보다 늦게 지정하세요.');
 const scale=t=>t<=x?t+a-x:t>=y?t+b-y:Math.round(a+(t-x)*(b-a)/(y-x));
 const changed=rows.map((r,i)=>i<first||i>last?r:mapTime33(r,scale));
 checkTimes33(changed,first,last,len,rows);
 return changed;
}
function mapTime33(r,scale){
 return {...r,start:scale(r.start),end:r.end==null?null:scale(r.end),text:r.text.replace(wordPattern,(m,t)=>Number.isFinite(parseTime(t))?'<'+clock(scale(parseTime(t)),true)+'>':m)};
}
function checkTimes33(rows,first,last,len,old){
 edges33(rows,old,first,last);
 for(let i=first;i<=last;i++){
  const r=rows[i],prev=rows[i-1],next=rows[i+1],stop=r.end??next?.start??len;
  if(r.start<0||r.start>=len||stop>len||stop<r.start||r.end===r.start)throw Error((i+1)+'행의 시간이 음원 또는 구간을 벗어납니다.');
  if(prev&&prev.start>r.start||next&&next.start<r.start||
    prev&&prev.start===r.start&&!duet33(prev,r)&&old[i-1].start!==old[i].start||
    next&&next.start===r.start&&!duet33(r,next)&&old[i+1].start!==old[i].start||
    prev?.end>r.start&&old[i-1].end<=old[i].start||
    next&&r.end>next.start&&old[i].end<=old[i+1].start)
    throw Error((i+1)+'행이 이웃한 줄과 겹칩니다. 범위를 조정하세요.');
  const limit=stop===r.start?(rows[i+2]?.start??len):stop;
  for(const part of r.text.split(' || '))for(const m of part.matchAll(wordPattern)){
   const t=parseTime(m[1]);
   if(t<r.start||t>limit||t===limit&&part.slice(m.index+m[0].length).trim())throw Error((i+1)+'행의 단어가 구간을 벗어납니다.');
  }
 }
}
// A moved start may cut off the *previous* line's last word.
function edges33(rows,old,first,last){
 for(const i of [first-1,last]){
  if(!rows[i]||!rows[i+1]||rows[i+1].start>=old[i+1].start)continue;
  const end=rows[i+1].start;
  if(duet33(rows[i],rows[i+1]))continue;
  for(const part of rows[i].text.split(' || '))for(const m of part.matchAll(wordPattern)){
   const t=parseTime(m[1]);
   if(t>end||t===end&&part.slice(m.index+m[0].length).trim())throw Error((i+1)+'행의 마지막 단어가 다음 줄과 겹칩니다.');
  }
 }
}
function trim33(rows,i,side,diff,len){
 const r=rows[i],end=r.end??rows[i+1]?.start??len;
 const a=r.start+(side==='start'?diff:0),b=end+(side==='end'?diff:0);
 if(!(a>=0&&b<=len&&a<b&&end>r.start))throw Error('시작과 끝의 순서를 확인하세요.');
 const out=rows.slice();
 out[i]={...mapTime33(r,t=>Math.round(a+(t-r.start)*(b-a)/(end-r.start))),start:a,end:side==='end'?b:r.end};
 checkTimes33(out,i,i,len,rows);return out;
}
function finishDrag33(l,d){
 if(!d?.diff)return;
 if(!d.side)return move30(d.diff);
 try{
  const rows=trim33(l.rows,d.i,d.side,d.diff,duration);
  change30(rows);tip30((d.i+1)+'행 '+(d.side==='start'?'시작 ':'끝 ')+signed30(d.diff)+' · 단어 시각도 맞췄습니다.');
 }catch(e){tip30(e.message)}
}
function startPins33(){
 const l=lab30;
 const indices=[...l.selected].sort((a,b)=>a-b);
 l.range=indices.length>1?[indices[0],indices.at(-1)]:[0,l.rows.length-1];
 const pins=$('pins33');pins.replaceChildren();
 for(const [k,i] of l.range.entries()){
  const row=make('div','pin33',''),select=document.createElement('select'),input=document.createElement('input');
  select.id='line33'+k;input.id='time33'+k;input.spellcheck=false;
  const label=k?'끝 기준점':'첫 기준점';
  select.ariaLabel=label+' 가사';input.ariaLabel=label+' 시각';
  l.rows.forEach((r,j)=>select.add(new Option((j+1)+'  '+(previewText(r.text)||'♪').slice(0,48),j)));
  select.selectedIndex=i;
  function reset(){l.range[k]=select.selectedIndex;input.value=l.rows[select.selectedIndex]?clock(l.rows[select.selectedIndex].start,true):''}
  reset();select.onchange=()=>{reset();preview33()};input.oninput=preview33;
  const bar=make('div','bar30','');
  bar.append(input,elementButton('','현재 위치',()=>{input.value=clock(time30(),true);preview33()}),elementButton('','듣기',()=>listen33(parseTime(input.value))));
  row.append(make('b','',label),select,bar);pins.append(row);
 }
 $('filter33').selectedIndex=0;
 preview33();
}
function issues33(rows,len,wave){
 const report=inspectWords({rows},0,len,diagnose({rows,adjust:0,notes:[]},0,len));
 return rows.map((r,i)=>{
  const gap=(rows[i+1]?.start??len)-r.start;
  if(report.bad.has(i)||r.end>len||r.end!=null&&r.end<=r.start)
   return [2,report.messages.find(m=>m.startsWith(clock(r.start,true)+'  '))?.split('  ')[1]||'종료 시각 오류'];
  if(!plain(r.text))return [0,'쉼'];
  if(!duet33(r,rows[i+1])&&Math.min(gap,(r.end??len)-r.start)<240)return [1,'240ms 미만'];
  if(wave){
   const at=match30(r,wave.cues);
   if(at===null)return [1,'근처에 뚜렷한 소리 없음'];
   return [Math.abs(at-r.start)>=200?1:0,'파형 '+signed30(at-r.start)];
  }
  return [0,'시간 형식 정상'];
 });
}
function preview33(){
 const l=lab30;if(!l||l.tab!==4)return;
 if(l.review)pause30();
 const [first,last]=l.range,box=$('audit33'),top=box.scrollTop;box.replaceChildren();
 const a=parseTime($('time330').value),b=parseTime($('time331').value);
 l.preview=null;
 try{
  l.preview=bounded33(l.rows,first,last,a,b,duration);
  show('summary33',(last-first+1)+'줄 · 첫 줄 '+signed30(a-l.rows[first].start)+' → 마지막 줄 '+signed30(b-l.rows[last].start));
 }catch(e){show('summary33',e.message)}
 $('fit33').disabled=!l.preview||a===l.rows[first]?.start&&b===l.rows[last]?.start;
 const rows=l.preview||l.rows,marks=issues33(rows,duration,l.wave33);
 const filter=$('filter33').selectedIndex;
 l.problems=[];
 rows.forEach((r,i)=>{
  const [level,msg]=marks[i],inside=i>=first&&i<=last;
  if(level&&(filter!==1||inside))l.problems.push({i,t:r.start});
  if(filter===1&&!inside||filter===2&&!level)return;
  const item=make('div','auditRow33 level'+level+(inside?' in33':''),'');
  const info=make('div','',''),diff=r.start-l.rows[i].start;
  info.append(make('strong','',(i+1)+'  '+(previewText(r.text)||'♪')),make('small','',msg+(diff?'   ·   변경 '+signed30(diff):'')));
  item.append(info,elementButton('',clock(r.start,true),()=>listen33(r.start)));
  box.append(item);
 });
 if(!box.childElementCount)box.append(make('p','','표시할 구간이 없습니다.'));
 box.scrollTop=top;
 show('count33',(filter===1?Math.max(0,last-first+1):rows.length)+'줄 중 '+l.problems.length+'줄 확인 필요');
 $('review33').disabled=!l.problems.length&&!l.review;
}
function listen33(t){
 if(!Number.isFinite(t))return tip30('분:초.밀리초 형식으로 입력하세요.');
 pause30();seek30(Math.max(0,t-550));play30();
}
function nextReview33(queue){
 const l=lab30;if(!l)return;
 pause30();
 if(!queue.length){tip30('의심 구간을 모두 들었습니다.');return}
 const {i,t}=queue.shift();
 seek30(clamp(t-800,0,Math.max(0,duration-2500)));
 l.review=queue;show('review33','연속 듣기 중지');
 tip30((i+1)+'행 · '+(previewText(l.rows[i].text)||'쉼')+' · 남은 구간 '+queue.length+'개');
 play30();
}
function initSync33(){
 on('range33',()=>tab30(4));
 on('reset33',()=>{lab30.range.forEach((i,k)=>$('time33'+k).value=lab30.rows[i]?clock(lab30.rows[i].start,true):'');preview33()});
 on('fit33',()=>{
  const l=lab30;preview33();if(!l.preview)return;
  const [first,last]=l.range;
  l.selected=new Set(l.rows.map((_,i)=>i).slice(first,last+1));l.anchor=first;
  change30(l.preview);tab30(0);seek30(l.rows[first].start);
  $('grid30').children[first]?.scrollIntoView({block:'nearest'});tip30('기준점 사이의 '+l.selected.size+'줄을 맞췄습니다. Ctrl+Z로 되돌릴 수 있습니다.');
 });
 $('filter33').onchange=preview33;
 on('find33',()=>{
  const l=lab30;
  if(!l.buffers[0])return tip30('파형을 준비한 뒤 다시 눌러 주세요.');
  l.wave33??=energy30(l.buffers[0]);preview33();
  tip30('원곡에서 소리가 커지는 지점을 비교합니다. 악기 소리도 포함되므로 표시된 부분을 직접 들어 보세요.');
 });
 on('review33',()=>{
  if(lab30.review)return pause30();
  if(!lab30.buffers[0])return tip30('음원을 먼저 준비해 주세요.');
  nextReview33(lab30.problems.slice());
 });
 initArchive33();initLatency33();
}

const side33=(b,x)=>b.b-b.a<32?null:x-b.a<=11?'start':b.b-x<=13?'end':null;
const role33=s=>/^\{(A|B|AB)\} /.exec(s)?.[1]||'',prefix33=r=>r?'{'+r+'} ':'',unrole33=s=>s.replace(/^\{(A|B|AB)\} /,'');
const field33=(role,a,b,c)=>prefix33(role)+(b?[a,b,c].join(' || ').trimEnd():c?[a,c].join(' || '):a);
function duet33(a,b){
 const x=role33(a?.text||''),y=role33(b?.text||'');
 return a?.start===b?.start&&((x==='A'&&y==='B')||(x==='B'&&y==='A'));
}
// Local kana transliteration. Preserve kanji as written, do not guess readings.
function roman33(s){
 const table={};
 for(const pair of ['あいうえお a i u e o','かきくけこ ka ki ku ke ko','さしすせそ sa shi su se so','たちつてと ta chi tsu te to','なにぬねの na ni nu ne no','はひふへほ ha hi fu he ho','まみむめも ma mi mu me mo','やゆよ ya yu yo','らりるれろ ra ri ru re ro','わゐゑをん wa wi we wo n','がぎぐげご ga gi gu ge go','ざじずぜぞ za ji zu ze zo','だぢづでど da ji zu de do','ばびぶべぼ ba bi bu be bo','ぱぴぷぺぽ pa pi pu pe po','ゔぁぃぅぇぉゃゅょ va a i u e o ya yu yo']){
  const [kana,...letters]=pair.split(' ');[...kana].forEach((k,i)=>table[k]=letters[i]);
 }
 table['ゔ']='vu';
 const str=s.normalize('NFKC').replace(/[ァ-ヶ]/g,k=>String.fromCharCode(k.charCodeAt(0)-96));
 let out='',double=false;
 for(let i=0;i<str.length;i++){
  const c=str[i],next=str[i+1];let syll=table[c]||c;
  if(c==='っ'){double=true;continue}
  if(c==='ー'&&/[aiueo]$/.test(out))syll=out.at(-1);
  if(/[きぎしじちぢにひびぴみり]/.test(c)&&next&&'ゃゅょ'.includes(next)){
   syll=syll.slice(0,-1)+(/^(sh|ch|j)/.test(syll)?'':'y')+table[next].slice(-1);i++;
  }else if(next&&'ぁぃぅぇぉ'.includes(next)&&'ふゔてでしちじう'.includes(c)){
   syll=({ふ:'f',ゔ:'v',て:'t',で:'d',し:'sh',ち:'ch',じ:'j',う:'w'})[c]+table[next];i++;
  }
  if(c==='ん'&&/^[aiueoy]/.test(table[next]||''))syll+="'";
  if(double)out+=syll.startsWith('ch')?'t':/^[bcdfghjkmprstvwz]/.test(syll)?syll[0]:'っ';
  out+=syll;double=false;
 }
 return out+(double?'っ':'');
}
function fillKana33(){
 const l=lab30;let n=0;
 const rows=l.rows.map((r,i)=>{
  if(!l.selected.has(i))return r;
  const parts=unrole33(r.text).split(/\s+\|\|(?:\s+|$)/);
  if(parts.length>2&&parts[1]||!/[ぁ-ゖァ-ヶｦ-ﾝ]/.test(parts[0]))return r;
  n++;return {...r,text:field33(role33(r.text),parts[0],roman33(plain(parts[0])),parts.slice(parts.length>2?2:1).join(' || '))};
 });
 if(n)change30(rows);
 tip30(n?n+'줄에 가나 로마자 발음을 넣었습니다. 한자는 직접 확인하세요.':'가나가 포함되고 발음이 비어 있는 줄을 선택해 주세요.');
}
let outputKey33='',delay33=0;
function latency33(){return mode==='edit'||beat||$('syncMaker').open?0:route34?route34.delay:delay33}
function applyDelay33(key){
 outputKey33=key;if(!route34)applyAuto34();
 const value=Number(getPref('outputs33',{})[key]);
 delay33=key&&Number.isFinite(value)?clamp(value,-3000,3000):0;
 $('delay33').value=delay33;
 show('output33',key?'기본 장치 · '+key.slice(0,6):'기본 장치 연결 대기');
 for(const id of ['setDelay33','delay33','resetDelay33'])$(id).disabled=!key;
 render(true);paintDesk28(true);
}
function initLatency33(){
 let busy=false;
 async function detect(){
  if(busy)return;busy=true;
  try{const key=await native28('output33');if(key!==outputKey33)applyDelay33(key)}
  catch{if(outputKey33)applyDelay33('')}
  finally{busy=false}
 }
 function save(ms){
  if(!outputKey33)return;
  if(!Number.isInteger(ms)||Math.abs(ms)>3000)return toast('−3000부터 3000까지 정수로 입력하세요.');
  storePref('outputs33',{...getPref('outputs33',{}),[outputKey33]:ms});applyDelay33(outputKey33);
  toast('기본 출력 장치의 가사 지연 '+signed30(delay33));
 }
 on('setDelay33',()=>save($('delay33').valueAsNumber));
 on('resetDelay33',()=>save(0));
 on('kana33',fillKana33);
 applyDelay33('');detect();setInterval(detect,5000);
 navigator.mediaDevices?.addEventListener('devicechange',detect);
 window.addEventListener('focus',detect);
}
