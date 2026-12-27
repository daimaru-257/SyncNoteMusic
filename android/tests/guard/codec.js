(async()=>{
 const read=()=>JSON.parse(Android.qaFrames()||'null'),sleep=n=>new Promise(r=>setTimeout(r,n)),log=s=>Android.qaLog(s);
 const wait=async(f,name)=>{for(let i=0;i<900;i++){if(f())return;await sleep(20)}throw Error(name+' '+Android.qaFrames()+' '+Android.qaTimes())};
 try{
  await wait(()=>loaded&&backupReady&&song,'boot');Android.qaCodec();
  await wait(()=>Android.qaCodecActive(),'codec ready');
  for(const width of [300,1000]){
    Android.qaRange(width);
    await wait(()=>read()?.[10]===2000+width&&read()[1]>=read()[2]*5,'stereo '+width);
    const f=read();
    if(f[3]!==48000||f[2]!==48*width||f[4]!==f[2]||!f[8]||f[5]!==3||Android.qaTimes()!=='[]')throw Error('frames '+f);
    log('PASS AAC stereo 48k '+width+'ms frames='+f[2]+' capacity='+f[4]+' played='+f[1]);
  }
  Android.qaRange(32000);
  await wait(()=>read()?.[15]&&read()[1]>0,'long stereo launch');
  send('seek',{value:32750});
  await wait(()=>read()?.[15]&&Android.qaNow()>32000,'stereo tail');
  await wait(()=>read()?.[15]&&read()[1]>70000&&Android.qaNow()<5000,'stereo wrap');
  let f=read();if(f[16]!==0||f[3]!==48000||f[2]!==1536000)throw Error('long AAC '+f);
  log('PASS long stereo AAC wrap without underrun');
  Android.qaStop();log('DONE')
 }catch(e){Android.qaStop();log('FAIL '+e.message+' '+e.stack)}
})();
