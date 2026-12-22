const player34={look:'classic',dynamic:false,smart:false,task:true,...getPref('player34',{})};
const marks34=getPref('marks34',[]),plans34=getPref('plans34',[]);
let window34=false,recording34=null,visualKey34='',armed34=false;
const say34=s=>show('notice34',s);
const persist34=()=>storePref('player34',player34);
function track34(t){
 if(!t)return;
 art($('vinyl34'),t);applyAuto34();
 const key=t.id+'|'+t.revision;
 if(key===visualKey34)return;visualKey34=key;
 const aura=$('aura34');
 aura.style.setProperty('--a34',palette(t));aura.style.setProperty('--b34','var(--tone)');
 if(!t.cover&&!hasDemo(t))return;
 const img=new Image();
 img.onload=()=>{
  if(key!==visualKey34)return;
  const c=document.createElement('canvas');c.width=c.height=16;
  const g=c.getContext('2d'),d=t.demo??0,n=hasDemo(t)?3:1,h=hasDemo(t)?2:1;
  g.drawImage(img,d%3*img.width/n,Math.floor(d/3)*img.height/h,img.width/n,img.height/h,0,0,16,16);
  const rgb=g.getImageData(0,0,16,16).data,colors=[];
  for(let j=0;j<4;j++){
   const sum=[0,0,0];let weight=0;
   for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const i=4*((y+8*Math.floor(j/2))*16+x+8*(j%2));
    const v=rgb.slice(i,i+3),w=1+Math.max(...v)-Math.min(...v);
    weight+=w;v.forEach((k,i)=>sum[i]+=k*w);
   }
   colors.push('rgb('+sum.map(k=>Math.round(k/weight)).join(',')+')');
  }
  colors.forEach((v,i)=>aura.style.setProperty('--'+'abcd'[i]+'34',v));
 };
 img.src=hasDemo(t)?'/albums.png':'/art/'+t.id;
}
function appearance34(){
 document.body.dataset.look34=player34.look;
 document.body.classList.toggle('dynamic34',player34.dynamic);
 for(const k of ['smart','dynamic','task'])$(k+'34').checked=player34[k];
 for(const b of all('#looks34 button'))b.setAttribute('aria-pressed',b.dataset.mode===player34.look);
 show('window34',window34?'닫기':'열기');
}
function pop34(){
 window34=!window34;appearance34();paintDesk28(true);
}
function open34(tab=0){
 if(!$('play34').open)$('play34').showModal();
 recording34=null;say34('');
 all('#tabs34 button').forEach((b,i)=>b.setAttribute('aria-pressed',i===tab));
 all('#play34 section').forEach((s,i)=>{s.hidden=i!==tab;s.scrollTop=0});
 if(tab===0)appearance34();
 if(tab===1)drawTime34();
 if(tab===2)drawRoutes34();
 if(tab===3)drawKeys34();
}
function actionRow34(box,title,detail,fn,remove){
 const row=make('div','line34',''),text=fn?elementButton('plain34','',fn):make('div','','');
 text.append(make('b','',title),make('p','',detail));
 row.append(text,elementButton('','삭제',remove));box.append(row);
}
function mark34(name){
 if(!nowTrack||!duration)return false;
 const pos=Math.round(msNow()),m={key:nowTrack.id,pos,name:name.trim()||clock(pos),label:label(nowTrack)};
 marks34.unshift(m);storePref('marks34',marks34);return true;
}
async function recall34(m){
 const t=findById(m.key);if(!t)return say34('현재 보관함에서 곡을 찾을 수 없습니다.');
 $('play34').close();
 if(live(t)){seek(m.pos);start()}else if(await choose(t,true,m.pos))changeQueue(songs,t);
}
function nextPlan34(hm,from=new Date()){
 const [h,m]=hm.split(':').map(Number),due=new Date(from);
 due.setHours(h,m,0,0);if(due<=from)due.setDate(due.getDate()+1);return due.getTime();
}
function drawTime34(){
 show('stamp34',clock(msNow()));
 const target=$('target34');target.replaceChildren(new Option('현재 곡 · '+songTitle(nowTrack),'current'));
 playlists.forEach((p,i)=>target.add(new Option('목록 · '+p.name,i)));
 if(!$('when34').value){const d=new Date(Date.now()+300000);$('when34').value=pad(d.getHours())+':'+pad(d.getMinutes())}
 const box=$('marks34');box.replaceChildren();
 for(const m of marks34)actionRow34(box,m.name,shortTime(m.pos)+' · '+m.label,()=>recall34(m),()=>{
  marks34.splice(marks34.indexOf(m),1);storePref('marks34',marks34);drawTime34()
 });
 const plans=$('plans34');plans.replaceChildren();
 for(const p of plans34)actionRow34(plans,p.label,(p.daily?'매일 '+p.hm:new Date(p.at).toLocaleString())+' · '+p.ids.length+'곡',null,()=>{
  plans34.splice(plans34.indexOf(p),1);storePref('plans34',plans34);drawTime34()
 });
}
function schedule34(){
 const hm=$('when34').value;if(!hm)return say34('예약 시각을 선택하세요.');
 const key=$('target34').value,list=key==='current'?null:playlists[+key];
 const ids=list?list.ids.filter(findById):nowTrack?[nowTrack.id]:[];
 if(!ids.length)return say34('재생할 수 있는 곡이 없습니다.');
 const at=nextPlan34(hm);
 if(plans34.some(p=>p.hm===hm))return say34('같은 시각에 등록된 예약이 있습니다.');
 plans34.push({ids,at,hm,daily:!!$('repeat34').selectedIndex,label:list?list.name:label(nowTrack)});
 try{localStorage.setItem('plans34',JSON.stringify(plans34))}catch{plans34.pop();return say34('예약을 저장할 공간이 부족합니다.')}
 drawTime34();say34('다음 재생 · '+new Date(at).toLocaleString());
}
async function runPlans34(now=Date.now()){
 if(armed34||!songs.length||!nowTrack||scanning)return;
 const p=plans34.find(v=>v.at<=now);if(!p)return;
 armed34=true;
 try{
  const late=now-p.at;
  if(p.daily)p.at=nextPlan34(p.hm,new Date(now));else plans34.splice(plans34.indexOf(p),1);
  storePref('plans34',plans34);
  if($('play34').open)drawTime34();
  const tracks=p.ids.map(findById).filter(Boolean);
  if(late>=120000||!tracks.length||dirty||beat||lab30||stage31||pendingLrc||mode==='edit'||document.querySelector('dialog[open]:not(#play34)')){
   toast('예약을 건너뛰었습니다. 편집 상태와 보관함, 시간을 확인하세요.');return false;
  }
  if(await playSet34(tracks)){toast('예약 재생 · '+p.label);return true}
  return false;
 }finally{armed34=false}
}
const defaults34={tools:'Ctrl+Alt+P',mark:'Ctrl+Alt+B',timers:'Ctrl+Alt+T',window:'Ctrl+Alt+L'};
let hotkeys34={...defaults34,...getPref('hotkeys34',{})};
const bindings34={
 tools:['재생 도구',()=>open34()],mark:['북마크 저장',()=>{if(mark34(''))toast('현재 위치를 저장했습니다.')}],
 timers:['북마크 · 예약',()=>open34(1)],window:['별도 가사 창',pop34],toggle:['재생 / 일시 정지',()=>toggle()],
 prev:['이전 곡',()=>skip(-1)],next:['다음 곡',()=>skip(1)],heart:['좋아요',()=>heart(nowTrack)],
 shuffle:['셔플',()=>$('shuffle').click()],loop:['반복 모드',()=>$('repeatAll').click()],
 queue:['대기열',openQueue],focus:['가사 크게 보기',()=>switchTo('focus')],library:['보관함',()=>switchTo('library')],
 studio:['싱크 스튜디오',()=>open30()],eq:['이퀄라이저',()=>$('eqQuick').click()]
};
function drawKeys34(){
 const box=$('hot34');box.replaceChildren();
 for(const [key,[name]] of Object.entries(bindings34)){
  const row=make('div','line34','');row.append(make('b','',name),elementButton('',recording34===key?'키를 누르세요':hotkeys34[key]||'지정',()=>{recording34=key;drawKeys34()}),elementButton('','해제',()=>{hotkeys34[key]='';recording34=null;storePref('hotkeys34',hotkeys34);drawKeys34()}));
  box.append(row);
 }
}
function key34(e){
 if(e.isComposing||e.repeat||e.metaKey)return;
 if(recording34&&e.code==='Escape'){e.preventDefault();recording34=null;drawKeys34();return}
 if(!recording34&&!document.querySelector('dialog[open]')&&mode==='library'&&selecting34&&!e.target.matches('input,select,textarea')){
  if(e.code==='Escape'||e.ctrlKey&&e.code==='KeyA'){e.preventDefault();e.stopImmediatePropagation();
   if(e.code==='Escape')clearSelection34();else chosen34=new Set(listing.map(t=>t.id));selectionBar34(false);return}
 }
 if(!e.ctrlKey&&!e.altKey||!/^(Key[A-Z]|Digit[0-9])$/.test(e.code))return;
 const name=[e.ctrlKey?'Ctrl':'',e.altKey?'Alt':'',e.shiftKey?'Shift':'',e.code.at(-1)].filter(Boolean).join('+');
 const key=Object.keys(bindings34).find(k=>hotkeys34[k]===name);
 if(recording34){
  e.preventDefault();e.stopImmediatePropagation();
  if(key&&key!==recording34)return say34(bindings34[key][0]+'에 이미 지정된 조합입니다.');
  hotkeys34[recording34]=name;storePref('hotkeys34',hotkeys34);recording34=null;drawKeys34();say34(name+' 저장 완료');return;
 }
 if(key&&mode!=='edit'&&!document.querySelector('dialog[open]')&&!e.target.matches('input,textarea,select,[contenteditable]')){
  e.preventDefault();e.stopImmediatePropagation();bindings34[key][1]();
 }
}
function init34(){
 on('hub34',()=>{document.body.classList.remove('openSide');open34()});
 on('prefs34',()=>{$('prefs').close();open34()});on('look34',()=>open34());on('close34',()=>$('play34').close());
 $('play34').addEventListener('close',()=>recording34=null);
 all('#tabs34 button').forEach((b,i)=>b.onclick=()=>open34(i));
 for(const [key,name] of Object.entries({classic:'기본',minimal:'미니멀',lp:'LP',poster:'포스터',lyrics:'가사 중심'})){
  const b=elementButton('',name,()=>{player34.look=key;persist34();appearance34();$('play34').close();switchTo('now')});
  b.dataset.mode=key;const img=make('i','sample34','');b.prepend(img);$('looks34').append(b);
 }
 for(const key of ['smart','dynamic','task'])$(key+'34').onchange=e=>{
  player34[key]=e.target.checked;persist34();appearance34();paintDesk28(true);
  if(key==='smart'&&shuffle)changeQueue(queue,nowTrack);
 };
 for(const id of ['pop34','window34'])on(id,pop34);
 on('select34',()=>{if(selecting34)clearSelection34();else selecting34=true;selectionBar34(false)});
 on('addMark34',()=>{if(mark34($('markName34').value)){$('markName34').value='';drawTime34();say34('북마크를 저장했습니다.')}});
 on('plan34',schedule34);
 on('resetKeys34',()=>{recording34=null;hotkeys34={...defaults34};storePref('hotkeys34',hotkeys34);drawKeys34()});
 window.addEventListener('keydown',key34,true);
 setInterval(()=>{if(!testing)runPlans34();if($('play34').open)show('stamp34',clock(msNow()))},1000);
 appearance34();initRoutes34();
}
