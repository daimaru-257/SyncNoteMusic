let filter35=null,chunks35=[],picked35=[],range35=[],plan35=null,issues35=[],pairs35=[],job35=null,valid35=0;
let labels35=getPref('labels35',{});
const say35=s=>show('notice35',s);
const normalize35=s=>String(s||'').trim().normalize('NFC').toLocaleLowerCase();
function reset35(){filter35=null;$('filterBar35').hidden=true}
function results35(items,title){
 if(!items.length)return say35('일치하는 곡이 없습니다.');
 $('vault35').close();switchTo('library');showPage('songs');
 filter35=new Set(items.map(t=>t.id));
 const bar=$('filterBar35');bar.hidden=false;
 bar.replaceChildren(make('b','',title+' · '+filter35.size+'곡'),elementButton('','전체 곡으로',()=>showPage('songs')));
 fill();
}
function item35(box,badge,title,detail,fn=null,warn=false,action='보기'){
 const el=make('div','vItem35',''),info=make('div','','');
 info.append(make('b','',title),make('p','',detail));
 el.append(make('i',warn?'warn35':'',badge),info);
 if(fn)el.append(elementButton('',action,fn));box.append(el);
}
function scope35(){
 const i=$('scope35').selectedIndex;
 range35=(i===0?picked35:i===1?listing:i===2?songs:nowTrack?[nowTrack]:[]).filter(t=>!hidden31.has(t.id));
 show('count35',range35.length.toLocaleString('ko')+'곡');
 show('hint35',range35.length===1?label(range35[0]):'검사와 사용자 태그 적용 범위');
 for(const id of ['fileList35','audioList35','auditList35'])$(id).replaceChildren();
 plan35=null;issues35=[];pairs35=[];
 $('apply35').disabled=$('issues35').disabled=$('pairs35').disabled=true;
 show('planStatus35','');chips35();say35('');
}
async function open35(tab=0,picked=null){
 if(!$('vault35').open){
  picked35=picked||listing.filter(t=>chosen34.has(t.id));
  $('scope35').options[0].disabled=!picked35.length;
  $('scope35').selectedIndex=picked35.length?0:tab===2&&nowTrack?3:tab===3&&listing.length?1:2;
  scope35();tab35(tab);$('vault35').showModal();
  try{
   const r=await native28('paths35');show('mode35',r.portable?'휴대용 모드':'로컬 보관함');
   show('missing35','연결이 끊긴 곡 '+r.missing+'곡');$('relink35').disabled=!r.missing;$('reverse35').disabled=!r.undo;
  }catch(e){say35(e.message)}
 }else tab35(tab);
}
function tab35(k){
 all('#vTabs35 button').forEach((b,i)=>b.setAttribute('aria-pressed',k===i));
 all('#vault35 .vPane35').forEach((b,i)=>{b.hidden=k!==i;if(!b.hidden)b.scrollTop=0});
 document.querySelector('.vScope35').hidden=k>3;
 if(!job35)say35(['사용자 태그는 보관함 기본 검색에서도 찾을 수 있습니다.','검사 결과를 누르면 해당 곡만 모아 봅니다.','오디오 지문은 원곡의 일부 구간에서 계산합니다.','미리보기 적용 전에는 파일이 바뀌지 않습니다.','다음 곡과 이전 곡 버튼으로 CUE 트랙을 이동합니다.','복원하면 현재 보관함 설정과 작업 보관본을 교체합니다.'][k]);
}
function cancel35(){if(job35?.stoppable)job35.stop=true}
async function task35(run,stoppable=false){
 if(job35)return;
 const job=job35={stop:false,stoppable};$('stop35').hidden=!stoppable;$('scope35').disabled=true;
 $('vault35').classList.add('busy35');
 try{await run(job)}catch(e){say35(e.message||String(e))}
 finally{if(job===job35)job35=null;$('stop35').hidden=true;$('scope35').disabled=false;$('vault35').classList.remove('busy35')}
}
function criterion35(field='all',text='',join='and'){
 if($('criteria35').childElementCount>=15)return say35('조건은 15개까지 사용할 수 있습니다.');
 const row=make('div','vRow35',''),how=document.createElement('select'),key=document.createElement('select'),value=document.createElement('input');
 how.ariaLabel='조건 결합';key.ariaLabel='검색 항목';value.ariaLabel='검색어';value.placeholder='검색어 또는 초성';value.maxLength=128;
 for(const [k,v] of Object.entries({and:'모두 일치',or:'하나 이상',not:'제외'}))how.add(new Option(v,k));
 for(const [k,v] of Object.entries({all:'전체',title:'제목',artist:'아티스트',album:'앨범',folderName:'폴더',genre:'장르',year:'연도',format:'형식',label:'사용자 태그',lyric:'가사 상태'}))key.add(new Option(v,k));
 how.value=join;key.value=field;value.value=text;
 row.append(how,key,value,elementButton('','×',()=>{row.remove();if(!$('criteria35').children.length)criterion35()},null,'조건 삭제'));$('criteria35').append(row);
}
function query35(items){
 const tests=all('#criteria35 .vRow35').map(r=>Array.from(r.children,x=>x.value)).filter(r=>r[2].trim()).map(([join,field,str])=>{
  const words=terms32(str);
  const match=t=>{
   if(field==='all')return matches32(t,words);
   const text=normalize35(field==='label'?(labels35[t.id]||[]).join(' '):field==='lyric'?statusOf(t):field==='artist'?names34(t).join(' '):t[field]);
   return words.every(w=>text.includes(w)||/^[ㄱ-ㅎ]+$/.test(w)&&initials32(text).includes(w));
  };
  return {join,match};
 });
 if(!tests.length)return [];
 const optional=tests.filter(c=>c.join==='or'),required=tests.filter(c=>c.join!=='or');
 return items.filter(t=>required.every(c=>c.match(t)===(c.join==='and'))&&(!optional.length||optional.some(c=>c.match(t))));
}
function chips35(){
 const counts=new Map();
 for(const t of range35)for(const s of labels35[t.id]||[])counts.set(s,(counts.get(s)||0)+1);
 const box=$('chips35');box.replaceChildren();
 for(const [key,n] of [...counts].sort((a,b)=>b[1]-a[1]).slice(0,100))box.append(elementButton('',key+' · '+n,()=>{
  $('labels35').value=key;results35(range35.filter(t=>labels35[t.id]?.includes(key)),key)
 }));
}
function tag35(remove){
 const tags=[...new Set($('labels35').value.split(/[,，]/).map(x=>x.trim()).filter(Boolean))];
 if(!range35.length||!tags.length)return say35('곡과 태그를 선택하세요.');
 if(range35.length>1&&!testing&&!confirm(range35.length+'곡에 태그 '+tags.join(', ')+'을 '+(remove?'제거':'추가')+'할까요?'))return;
 const next={...labels35};
 for(const t of range35){
  const old=next[t.id]||[];
  next[t.id]=remove?old.filter(v=>!tags.includes(v)):[...new Set([...old,...tags])];
  if(!next[t.id].length)delete next[t.id];
 }
 try{localStorage.setItem('labels35',JSON.stringify(next))}catch{return say35('저장 공간이 부족합니다. 대상 곡 수를 줄여 주세요.')}
 labels35=next;for(const t of range35)searchText32.delete(t);
 chips35();say35(range35.length+'곡의 사용자 태그를 저장했습니다.');fill();
}
function auditAlbums35(items){
 const grouped=new Map();
 for(const t of items){const key=albumKey(t);if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(t)}
 const results=[];
 for(const tracks of grouped.values()){
  const missing=[],discs=new Map();
  const cover=tracks.filter(t=>!t.cover&&!hasDemo(t));if(cover.length)missing.push('표지 없음 '+cover.length+'곡');
  for(const [bit,name] of [[1,'제목'],[2,'아티스트'],[4,'앨범'],[8,'트랙 번호']]){
   const n=tracks.filter(t=>t.missing35&bit).length;if(n)missing.push(name+' 누락 '+n+'곡');
  }
  for(const t of tracks){
   const disc=t.disc||1;if(!discs.has(disc))discs.set(disc,{seen:new Set(),max:0});
   const d=discs.get(disc);d.max=Math.max(d.max,t.trackCount35||0,t.number||0);
   if(t.number&&d.seen.has(t.number))missing.push('디스크 '+disc+' · '+t.number+'번 중복');
   if(t.number)d.seen.add(t.number);
  }
  for(const [disc,d] of discs){
   const numbers=[];for(let i=1;i<=Math.min(999,d.max);i++)if(!d.seen.has(i))numbers.push(i);
   if(numbers.length)missing.push('디스크 '+disc+' · '+numbers.slice(0,25).join(', ')+(numbers.length>25?' 외':'')+'번 없음');
   if(d.max>999)missing.push('트랙 수 확인 필요');
  }
  results.push({tracks,missing});
 }
 return results.sort((a,b)=>b.missing.length-a.missing.length);
}
function albums35(){
 const box=$('auditList35');box.replaceChildren();issues35=[];
 const results=auditAlbums35(range35);
 for(const [i,{tracks,missing}] of results.entries()){
  if(missing.length)issues35.push(...tracks);
  if(i<350)item35(box,missing.length?'확인':'정상',tracks[0].album+' · '+tracks.length+'곡',missing.join(' / ')||'확인 가능한 정보에 누락이 없습니다.',()=>results35(tracks,tracks[0].album),!!missing.length);
 }
 $('issues35').disabled=!issues35.length;
 say35(results.length+'개 앨범 중 '+results.filter(r=>r.missing.length).length+'개 확인 필요 · 선택한 범위 기준'+(results.length>350?' · 상위 350개 표시':''));
}
async function lyricState35(t){
 if(hasDemo(t))return '';
 if(t.manual||t.lyric){
  const f=t.manual||await asFile('/sub/'+t.id,t.lyric);
  const text=await readLyricText(f);
  if(!text.trim())return '빈 가사';
  const d=read30(text,f.name);
  return d.rows.some(r=>plain(r.text).trim())?'':'시간 없음';
 }
 if(t.embedded&&t.format==='mp3')return (await embeddedLyrics(await asFile('/music/'+t.id,t.filename)))?.rows.length?'':'내장 시간 없음';
 return '미연결';
}
async function scanLyrics35(job){
 const box=$('auditList35');box.replaceChildren();issues35=[];let done=0;
 for(const t of range35){
  if(job.stop)break;
  let issue;
  try{issue=await lyricState35(t)}catch{issue='읽기 실패'}
  if(issue){
   issues35.push(t);
   if(issues35.length<=350)item35(box,issue,t.title,t.artist,()=>results35([t],issue),true);
  }
  if(++done%50===0){say35(done+' / '+range35.length+'곡 검사 중');await wait35()}
 }
 $('issues35').disabled=!issues35.length;
 say35((job.stop?'중단 · ':'')+done+'곡 중 '+issues35.length+'곡 확인 필요'+(issues35.length>350?' · 첫 350곡 표시':''));
 if(!issues35.length)box.append(make('p','','확인한 곡에서 가사 누락을 찾지 못했습니다.'));
}
const wait35=()=>new Promise(resolve=>setTimeout(resolve,0));
async function preview35(op){
 const tracks=range35.filter(t=>!hasDemo(t));
 if(op==='plan35'&&!tracks.length)return say35('개인 보관함에서 정리할 곡을 선택하세요.');
 const box=$('fileList35');box.replaceChildren();plan35=null;$('apply35').disabled=true;show('planStatus35','');
 say35('파일 상태 확인 중…');
 const plan=await native28(op,{name:$('layout35').value,ids:tracks.map(t=>t.id)});
 if(!plan)return say35('취소했습니다.');
 plan35=plan;
 let offset=0;
 const total=plan.moves.length+plan.skipped.length;
 const more=elementButton('','',()=>{more.remove();appendPage()});
 function appendPage(){
  const end=Math.min(offset+100,total);
  for(;offset<end;offset++){
   const m=plan.moves[offset];
   if(m)item35(box,m.key?'음원':'가사',m.from,'→ '+m.to);
   else item35(box,'제외',plan.skipped[offset-plan.moves.length],'',null,true);
  }
  if(offset<total){more.textContent='더 보기 · '+offset+' / '+total;box.append(more)}
 }
 appendPage();
 const action=plan.kind==='repair'?'다시 연결':plan.kind==='undo'?'되돌리기':'이동';
 show('planStatus35',action+' '+plan.moves.length+'개 · 제외 '+plan.skipped.length+'개');
 show('apply35',action+' 적용');$('apply35').disabled=!plan.moves.length;
 say35((plan.kind==='repair'?'파일 자체는 옮기지 않습니다. 경로를 확인하세요.':'원본 경로와 대상 경로를 확인하세요.'));
}
async function commit35(){
 if(!plan35||dirty||pendingLrc)return say35('먼저 편집 중인 가사를 저장하고 미리보기를 확인하세요.');
 if(!confirm($('planStatus35').textContent+'\n'+(plan35.kind==='move'?'실제 파일을 옮깁니다. 이전 이동 기록은 새 기록으로 교체됩니다.':'선택한 변경을 적용합니다.')+' 계속할까요?'))return;
 say35('파일을 확인하고 적용하고 있습니다. 완료될 때까지 기다려 주세요.');
 await snapshotPrefs28();await native28('commit35',{key:plan35.token});
 plan35=null;$('vault35').close();send('refresh');toast('변경을 적용했습니다. 보관함을 다시 읽습니다.');
}
function init35(){
 criterion35();
 on('tools35',()=>open35());on('manage35',()=>{$('prefs').close();open35(3)});
 on('close35',()=>{if(job35)return say35('작업이 끝난 뒤 닫으세요.');$('vault35').close()});
 $('vault35').oncancel=e=>{if(job35){e.preventDefault();cancel35()}};
 $('scope35').onchange=scope35;
 all('#vTabs35 button').forEach((b,i)=>b.onclick=()=>{if(!job35)tab35(i)});
 on('stop35',cancel35);on('add35',()=>criterion35());on('clear35',()=>{$('criteria35').replaceChildren();criterion35()});
 on('search35',()=>results35(query35(range35),'고급 검색'));
 on('tag35',()=>tag35(false));on('untag35',()=>tag35(true));
 on('albums35',albums35);on('lyrics35',()=>task35(scanLyrics35,true));on('issues35',()=>results35(issues35,'확인할 곡'));
 for(const [id,op] of [['preview35','plan35'],['reverse35','undo35'],['relink35','repair35']])on(id,()=>task35(()=>preview35(op)));
 on('apply35',()=>task35(commit35));
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey&&e.shiftKey&&e.code==='KeyB'&&!e.repeat&&!e.defaultPrevented&&!document.querySelector('dialog[open]')&&!e.target.matches('input,textarea,select')){e.preventDefault();open35()}
 });
 initAudio35();initBackup35();
}
