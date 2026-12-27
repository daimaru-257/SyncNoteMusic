(async()=>{
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const log=s=>Android.qaLog(s);
 try{
 while(!backupReady||!loaded||!song)await sleep(50);
 Android.qaStop();await sleep(450);Android.qaTracing();Android.qaRange(300);await sleep(130);Android.qaStart();
 for(let i=0;i<54;i++){
  await sleep(80);
  log('TRACE '+Android.qaFrames()+' pos '+Android.qaNow()+' seek '+Android.qaTimes());
  if(i===20)send('speed',{value:1.5});if(i===35)send('seek',{value:2150});
 }
 Android.qaStop();await sleep(150);log('DONE')
 }catch(e){Android.qaStop();log('FAIL '+e.stack)}
})();
