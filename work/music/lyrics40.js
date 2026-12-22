async function readLyricText(file){
 if(file.size>5242880)throw Error('5MB 이하의 가사 파일을 선택해 주세요.');
 const buffer=await file.arrayBuffer(),a=new Uint8Array(buffer);
 const code=a[0]===255&&a[1]===254?'utf-16le':a[0]===254&&a[1]===255?'utf-16be':'utf-8';
 let s;try{s=new TextDecoder(code,{fatal:true}).decode(buffer)}catch{s=new TextDecoder('euc-kr').decode(buffer)}
 return s;
}
async function decodeLyrics(file){
 const parsed=read30(await readLyricText(file),file.name);if(!parsed.rows.length)throw Error('시간이 있는 가사를 찾지 못했습니다. [00:01.00]가사 형식을 확인하세요.');
 return parsed;
}
// Standalone lyric inspection never requires a loaded track or changes the editor.
async function auditFile40(file){
 const data=await decodeLyrics(file);
 const result=inspectWords(data,data.adjust,0,diagnose(data,0,0));
 return {data,issues:result.messages};
}
async function standalone40(m){
 try{
  const file=new File([Uint8Array.from(atob(m.data),c=>c.charCodeAt(0))],m.name);
  const {data,issues}=await auditFile40(file);
  const box=sheet(tr40('가사 검사'));
  box.append(make('h3','',file.name),make('p','',data.rows.length+' '+tr40('가사 줄')+'  ·  '+tr40('오류')+' '+issues.length));
  for(const s of issues.slice(0,80))box.append(make('p','',s));
  if(nowTrack&&!hasDemo(nowTrack))box.append(elementButton('primary',tr40('현재 곡에 적용'),()=>{$('sheet').close();openLyrics(file)}));
  for(const r of data.rows.slice(0,250))box.append(make('p','',clock(r.start,true)+'   '+plain(r.text)));
  if(data.rows.length>250)box.append(make('p','',tr40('첫 250줄 미리보기')));
 }catch(e){sheet(tr40('가사 검사')).append(make('p','',e.message))}
}
let incoming40=Promise.resolve();
async function import40(m){
 const selected=m.ids40.map(id=>localSongs.find(t=>t.id===id)).filter(Boolean);
 if(!selected.length)return toast(tr40('음원을 열 수 없습니다.'));
 if(m.action40==='audit'){
  if(!nowTrack){showDemo=false;songs=localSongs;changeQueue(selected,selected[0]);showPage('songs');await choose(selected[0],false);}
  if(document.querySelector('dialog[open]'))return toast('열린 창을 닫고 다시 시도하세요.');
  await open35(1,selected);await task35(scanLyrics35,true);return;
 }
 if(m.action40==='queue'&&!nowTrack&&desktop28.resume){
  const state=expandSession32(getPref('session28',null)),plan=restorePlan28(state,localSongs);
  if(plan){
   showDemo=false;songs=localSongs;queue=plan.base;deck=plan.order;step=deck.indexOf(plan.track);
   showPage('songs');await choose(plan.track,false,plan.position,true);
  }
 }
 if(m.action40==='queue'&&nowTrack&&!showDemo){
  songs=localSongs;insertSongs(selected,true);fill();return;
 }
 if(!confirmReplace()||stage31||beat||$('syncMaker').open||$('lab30').open)return;
 const first=selected[0],old=songs,demo=showDemo;
 showDemo=false;songs=localSongs;
 if(!await choose(first,m.action40==='play',0,true)){showDemo=demo;songs=old;return}
 changeQueue(selected,first);showPage('songs');
 switchTo(m.action40==='lyrics'?'edit':'library');
 if(m.action40==='queue')openQueue();
}
