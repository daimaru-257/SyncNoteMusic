;(async()=>{
 const sleep=ms=>new Promise(r=>setTimeout(r,ms)),log=m=>Android.qaLog(m);
 async function until(fn){for(let i=0;i<120;i++){if(fn())return;await sleep(125)}throw Error('timeout '+fn+' '+[id,mode,time,active,playing])}
 try{
  await until(()=>loaded&&backupReady&&song);
  if(id!=='d0')throw Error('unexpected test session');
  const raw=['[00:00.00]오후의 산책','[00:02.00]창문 너머로','[00:04.00]木漏れ日の午後||こもれびのごご||햇살이 비친 오후','[00:06.00]나란히 걷는 길','[00:08.00]데모 가사','[00:10.00]<00:10.00>작은 <00:11.00>꽃 한 송이','[00:12.00]다시 돌아와','[00:14.00]저녁이 오면','[00:16.00]하늘을 보며','[00:18.00]한 걸음 더'].join('\n');
  if(!Android.qaLyric(raw))throw Error('write');
  send('read',{id});await until(()=>doc.raw.includes('木漏れ日'));
  Object.assign(prefs,{editorLayout:false,split:false,transitions:'normal',layerView:{mask:7,lead:0},hideTransport:false});
  applyPrefs();closeSheet();chooseView('player');changeMode('cover');await sleep(1750);
  log('cover');$('lyricMode').click();await sleep(1300);Android.qaStart();
  await until(()=>playing&&time>100);let seen=new Set(),end=Date.now()+17000;
  while(time<12600&&Date.now()<end){
   const n=active,b=$('lines').children[n];
   if(b&&!seen.has(n)){seen.add(n);const style=getComputedStyle(b);
    log('row '+[n,mode,time,Android.qaNow(),style.fontSize,style.fontWeight,style.fontFamily,!!lyricWipe,...[...b.querySelectorAll('small')].map(x=>getComputedStyle(x).fontWeight)].join(' '))}
   await sleep(55)
  }
  if(time<12000||seen.size<5)throw Error('playback');
  $('lines').children[4].click();await until(()=>active===4&&Android.qaNow()>=7900&&Android.qaNow()<10000);
  log('PASS native WAV + local LRC + tap '+[time,Android.qaNow()]);Android.qaStop();await sleep(800);$('lyricMode').click();await sleep(1000);log('done')
 }catch(e){Android.qaStop();log('FAIL '+e)}
})();
