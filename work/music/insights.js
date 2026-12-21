// Rules are declarative. Resolve them against the live library rather than storing matching IDs.
const smartRules=getPref('smartRules.v1',[]);
let ruleId='',editingRule='';
const fields26={
 artist:['아티스트'],title:['제목'],album:['앨범'],folderName:['폴더'],format:['파일 형식'],
 favorite:['좋아요',['표시함','표시 안 함']],lyric:['가사 상태',['가사 있음','없음','시간 확인','검수 완료','검수 대기']],
 plays:['재생 횟수',null,'회'],minutes:['감상 시간',null,'분'],days:['마지막 재생',null,'일'],added:['추가한 지',null,'일']
};
function ruleMatch(track,c,now){
 const h=stats(track),value=c.value;
 if(c.key==='favorite')return likes.has(track.id)===(value==='표시함');
 if(c.key==='lyric'){
  const state=statusOf(track);
  return value==='가사 있음'?state!=='없음':value==='검수 대기'?!['검수 완료','없음'].includes(state):state===value;
 }
 if(fields26[c.key][2]){
  if(c.key==='days'&&!h.last)return false;
  const n=c.key==='plays'?h.plays:c.key==='minutes'?h.ms/60000:
    Math.floor(Math.max(0,now-(c.key==='days'?h.last:hasDemo(track)?now:track.date))/86400000);
  return c.op==='gte'?n>=+value:n<=+value;
 }
 const a=String(track[c.key]||'').toLocaleLowerCase(),b=value.toLocaleLowerCase();
 return c.op==='equal'?a===b:c.op==='not'?!a.includes(b):a.includes(b);
}
function filterRule(rule,tracks){
 const now=Date.now(),method=rule.logic==='any'?'some':'every';
 const result=tracks.filter(t=>rule.conditions[method](c=>ruleMatch(t,c,now)));
 return result.sort((a,b)=>{
  const k=rule.order;
  const diff=k==='date'?b.date-a.date:k==='title'?0:stats(b)[k]-stats(a)[k];
  return diff||a.title.localeCompare(b.title,'ko',{numeric:true});
 });
}
function populate26(el,items,selected){
 el.replaceChildren(...items.map(([key,label])=>new Option(label,key)));
 if(items.some(x=>x[0]===selected))el.value=selected;
}
function resolveSmart(data){
 const rule=smartRules.find(r=>r.id===ruleId);
 populate26($('rulePick'),[['','기본 목록'],...smartRules.map(r=>[r.id,r.name])],ruleId);
 $('ruleEdit').hidden=!rule;
 $('smartPanel').classList.toggle('customList',!!rule);
 if(!rule)return null;
 const result=filterRule(rule,data);
 show('smartHint',result.length+'곡　'+rule.conditions.length+'개 조건 중 '+(rule.logic==='any'?'하나 이상 일치':'모두 일치'));
 return result;
}
function readRules(){
 const conditions=all('#ruleRows .ruleRow').map(row=>({
  key:row.children[0].value,op:row.children[1].value,value:row.children[2].value.trim()
 }));
 return {name:$('ruleName').value.trim(),logic:$('ruleLogic').value,order:$('ruleSort').value,conditions};
}
function rulePreview(){
 const r=readRules();
 const valid=r.conditions.every(c=>c.value&&(!fields26[c.key][2]||Number.isFinite(+c.value)&&+c.value>=0));
 const result=valid?filterRule(r,songs):[];
 $('ruleSave').disabled=!valid||!r.name;
 show('ruleCount',valid?'현재 '+result.length+'곡'+(result.length?'  ·  '+result.slice(0,3).map(t=>t.title).join(', '):''):'각 조건에 검색어나 0 이상의 숫자를 입력하세요.');
 $('moreRule').disabled=r.conditions.length>=8;
 all('.removeRule').forEach(b=>b.disabled=r.conditions.length===1);
}
function addCriterion(c={key:'artist'}){
 const row=make('div','ruleRow',''),key=document.createElement('select'),op=document.createElement('select');
 key.setAttribute('aria-label','조건 종류');op.setAttribute('aria-label','비교 방식');
 populate26(key,Object.entries(fields26).map(([k,v])=>[k,v[0]]),c.key);
 const del=elementButton('removeRule','×',()=>{row.remove();rulePreview()},null,'조건 삭제');
 function rebuild(init={}){
  const [label,options,unit]=fields26[key.value],input=document.createElement(options?'select':'input');
  input.setAttribute('aria-label',label+' 조건값');
  op.hidden=!!options;
  if(options)populate26(input,options.map(v=>[v,v]),init.value);
  else{
   populate26(op,unit?[['gte','이상'],['lte','이하']]:[['has','포함'],['equal','일치'],['not','제외']],init.op);
   input.type=unit?'number':'text';input.placeholder=unit?'숫자 ('+unit+')':label+' 입력';
   input.value=init.value??'';if(unit)input.min=0;
  }
  row.replaceChildren(key,op,input,del);rulePreview();
 }
 $('ruleRows').append(row);key.onchange=()=>rebuild();rebuild(c);
}
function editRule(rule){
 editingRule=rule?.id||'';
 $('ruleDelete').hidden=!rule;$('ruleName').value=rule?.name||'';
 $('ruleLogic').value=rule?.logic||'all';$('ruleSort').value=rule?.order||'plays';
 $('ruleRows').replaceChildren();
 for(const c of rule?.conditions||[{key:'artist'}])addCriterion(c);
 $('ruleDialog').showModal();$('ruleName').focus();
}
function applyRuleSelection(id){
 ruleId=id;$('shelf').scrollTop=0;fill();
}
function initInsights(){
 on('ruleAdd',()=>editRule());on('moreRule',()=>addCriterion());
 on('ruleEdit',()=>editRule(smartRules.find(r=>r.id===ruleId)));
 $('rulePick').onchange=e=>applyRuleSelection(e.target.value);
 $('ruleDialog').oninput=rulePreview;
 $('ruleDialog').onchange=rulePreview;
 on('ruleDelete',()=>{
  const i=smartRules.findIndex(r=>r.id===editingRule);
  if(i<0||!confirm('이 스마트 목록을 삭제할까요? 음악 파일은 그대로 유지됩니다.'))return;
  smartRules.splice(i,1);storePref('smartRules.v1',smartRules);
  $('ruleDialog').close();applyRuleSelection('');
 });
 on('ruleSave',()=>{
  const rule=readRules();rule.id=editingRule||crypto.randomUUID();
  if(smartRules.some(r=>r.id!==rule.id&&r.name===rule.name))return show('ruleCount','이미 사용 중인 이름입니다.');
  const i=smartRules.findIndex(r=>r.id===rule.id);
  if(i<0)smartRules.push(rule);else smartRules[i]=rule;
  storePref('smartRules.v1',smartRules);$('ruleDialog').close();applyRuleSelection(rule.id);
 });
 on('insightsOpen',()=>{paintInsights();$('insights').showModal()});
 for(const b of all('#periodBar button'))b.onclick=()=>{statPeriod=+b.dataset.days;paintInsights()};
 $('rankGroup').onchange=paintInsights;
 setInterval(()=>{if($('insights').open&&!audio.paused&&!document.querySelector('#insights :is(.day26,.rank26):is(:hover,:focus)'))paintInsights()},5000);
}

// Day keys use the local calendar, including daylight-saving transitions.
const daily26=getPref('daily26',{});let statPeriod=7;
function localDay(back=0,date=new Date()){
 const d=new Date(date.getFullYear(),date.getMonth(),date.getDate()-back,12);
 return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
}
function trimDaily26(date=new Date()){
 const oldest=localDay(29,date);let changed=false;
 for(const day of Object.keys(daily26))if(day<oldest){delete daily26[day];changed=true}
 if(changed)storePref('daily26',daily26);
}
trimDaily26();
function recordDay(id,ms,counted,date=new Date()){
 const key=localDay(0,date);
 if(!daily26[key]){
  trimDaily26(date);
  daily26[key]={};
 }
 const row=daily26[key][id]??=[0,0];row[0]+=ms;if(counted)row[1]++;
}
function aggregate26(tracks,period,group){
 const keys=Array.from({length:period},(_,i)=>localDay(period-i-1));
 const chart=keys.map(()=>0),rank=new Map();
 let time=0,plays=0,heard=0;
 for(const t of tracks){
  let ms=0,count=0;
  if(!period){ms=stats(t).ms;count=stats(t).plays}
  else keys.forEach((key,i)=>{
    const pair=daily26[key]?.[t.id];if(!pair)return;
    chart[i]+=pair[0];ms+=pair[0];count+=pair[1];
  });
  if(!ms)continue;
  time+=ms;plays+=count;heard++;
  const key=group==='artist'?t.artist:group==='album'?albumKey(t):t.id;
  if(!rank.has(key))rank.set(key,{title:group==='artist'?t.artist:group==='album'?t.album:t.title,
   sub:group==='album'?t.albumArtist||t.artist:t.artist,ms:0,count:0,tracks:[]});
  const item=rank.get(key);item.ms+=ms;item.count+=count;item.tracks.push(t);
 }
 return {time,plays,heard,keys,chart,ranking:[...rank.values()].sort((a,b)=>b.ms-a.ms||b.count-a.count)};
}
function paintInsights(){
 const group=$('rankGroup').value;
 const {time,plays,heard,keys,chart,ranking}=aggregate26(songs,statPeriod,group);
 for(const b of all('#periodBar button'))b.setAttribute('aria-pressed',+b.dataset.days===statPeriod);
 $('totals26').replaceChildren(...[['감상 시간',spanTime(time)],['재생 횟수',plays+'회'],['들어 본 곡',heard+'곡']].map(([k,v])=>{
  const box=make('div','','');box.append(make('small','',k),make('strong','',v));return box;
 }));
 $('chartWrap').hidden=!statPeriod;
 if(statPeriod){
  const max=Math.max(...chart,1);
  const label=i=>Number(keys[i].slice(5,7))+'월 '+Number(keys[i].slice(-2))+'일 · '+spanTime(chart[i]);
  show('chartValue',label(chart.length-1));
  $('dailyChart').classList.toggle('month',statPeriod===30);
  $('dailyChart').replaceChildren(...chart.map((ms,i)=>{
   const b=elementButton('day26','',()=>show('chartValue',label(i)),null,label(i));
   const bar=make('i',ms?'listened':'','');bar.style.height=Math.max(3,ms/max*73)+'%';
   b.append(bar,make('span','',i===chart.length-1?'오늘':Number(keys[i].slice(-2))+'일'));
   b.onmouseenter=b.onfocus=b.onclick;return b;
  }));
 }
 $('rankRows').replaceChildren(...ranking.slice(0,10).map((r,i)=>{
  const b=elementButton('rank26','',async()=>{
   if(beat||$('syncMaker').open)return;
   $('insights').close();const t=r.tracks[0];
   if(live(t)){changeQueue(r.tracks,t);start()}
   else if(await choose(t))changeQueue(r.tracks,t);
  },null,r.title+' 재생');
  const cover=make('span','cover','');art(cover,r.tracks[0]);
  const desc=make('div','','');desc.append(make('strong','',r.title),make('small','',group==='artist'?r.tracks.length+'곡':r.sub));
  b.append(make('b','',String(i+1)),cover,desc,make('small','',r.count+'회'),make('span','',spanTime(r.ms)));return b;
 }));
 if(!ranking.length)$('rankRows').append(make('p','','이 기간에 들은 곡이 없습니다.'));
 show('statNote',(showDemo?'데모 보관함':'현재 보관함')+' 기준 · 감상 시간이 긴 순서입니다. '+(statPeriod?'날짜별 기록은 2.6부터 이 PC에 최근 30일간 보관합니다.':'이전 버전의 누적 기록을 포함합니다.'));
}
