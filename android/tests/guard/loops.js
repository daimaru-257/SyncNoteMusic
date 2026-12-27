(async()=>{
 const sleep=ms=>new Promise(r=>setTimeout(r,ms)),log=m=>Android.qaLog(m),read=()=>JSON.parse(Android.qaFrames()||'null');
 const pass=(v,msg)=>log((v?'PASS ':'BROKEN ')+msg);
 async function until(pred,msg,limit=7000){
   const end=performance.now()+limit;
   while(performance.now()<end){const v=read();if(pred(v))return v;await sleep(12)}
   throw Error(msg+' '+Android.qaFrames()+' now='+Android.qaNow()+' fallback='+Android.qaTimes()+' id='+id+' round='+round+' playing='+playing)
 }
 try{
  await until(()=>loaded&&backupReady&&song,'init');
  Android.qaStop();await sleep(400);Android.qaRange(300);await sleep(130);Android.qaStart();
  await until(v=>v&&v[1]>v[2]*3,'initial cycles');
  pass(loopA===2000&&loopB===2300&&playing&&id==='d0','preset before playback');
  // CRC-32 of the exact [2s,B) little-endian PCM samples in the deterministic demo WAV.
  const crc={300:1672146478,1000:58809004,301:336354087,750:3004222829};
  for(const [width,rate] of [[300,1],[300,1.5],[1000,1],[1000,1.5],[301,2],[750,0.5],[1000,1.25]]){
   send('speed',{value:rate});await sleep(100);send('loop',{a:2000,b:2000+width});
   await sleep(120);
   let r=await until(v=>v&&v[5]===3&&v[7]===rate&&v[10]===2000+width&&v[1]>=v[2],'running');
   const first=r,n=r[2],hz=r[3],cycles=width<=301?15:6;
   let good=n===Math.round(Math.ceil(width*hz/1000)/rate)&&r[13]===1&&r[14]&&r[4]===n&&r[8]===crc[width],prev=r;
   let maxStep=0,lastTime=r[0],stall=0,samples=0;
   while(r[1]-first[1]<cycles*n){
    if(r[0]-first[0]>cycles*width/rate+3500)throw Error('stalled '+width+' '+rate);
    await sleep(12);r=read();const pos=Android.qaNow();
    good=good&&pos>=2000&&pos<2000+width&&r[1]>=prev[1]&&r[5]===3&&r[8]===crc[width];
    maxStep=Math.max(maxStep,(r[1]-prev[1])*1000/hz);stall=Math.max(stall,r[0]-lastTime);
    if(r[1]>prev[1])lastTime=r[0];prev=r;samples++;
   }
   const elapsed=r[0]-first[0],expected=(r[1]-first[1])*1000/hz,delta=(elapsed-expected)/cycles;
   pass(good&&Math.abs(delta)<35&&stall<300&&maxStep<width/rate&&JSON.parse(Android.qaTimes()).length===0,
    'loop '+width+'ms x'+rate+' frames='+n+' capacity='+r[4]+' hz='+hz+' crc='+r[8]+' cycles='+cycles+' meanErrorMs='+delta.toFixed(2)+' maxStallMs='+Math.round(stall)+' maxStepMs='+Math.round(maxStep)+' polls='+samples)
  }
  send('pause');await until(v=>v&&v[5]===2&&!playing,'pause');await sleep(150);
  const paused=read()[1];await sleep(480);pass(read()[1]===paused,'pause has stationary head');
  send('seek',{value:2210});await sleep(180);pass(Math.abs(Android.qaNow()-2210)<=1&&!playing,'paused seek within selection');
  send('play');await until(v=>v&&v[1]>=v[2],'resume');pass(playing&&read()[6]>0,'resume from offset');
  send('speed',{value:1});await sleep(200);Android.qaRange(0);
  await until(v=>!v&&playing&&loopA===-1&&Android.qaNow()>3100,'exit');pass(true,'clear resumes original player');
  Android.qaRange(299);await sleep(180);pass(!read()&&loopA===-1,'invalid range rejected');
  Android.qaRange(1000);Android.qaRange(301);Android.qaRange(300);
  await until(v=>v&&v[2]===6615&&v[1]>v[2],'rapid changes');
  pass(read()[8]===crc[300],'rapid replacement keeps last samples');
  send('sleepAfter',{enabled:true});await until(v=>!v&&sleepAfter&&playing&&loopA===-1,'sleep');
  pass(true,'sleep after exits loop');send('sleepAfter',{enabled:false});
  send('train',{id,a:2000,b:2300,base:100,count:3,lead:1,gap:1,step:25});
  let q=await until(v=>v&&v[11]===1&&v[12]>0,'lead');
  pass(q[5]!==3,'practice lead silent');
  for(let stage=1;stage<=3;stage++){
   q=await until(v=>v&&v[11]===stage&&v[5]===3&&v[1]>0,'round '+stage);
   pass(q[7]===1+(stage-1)*0.25,'practice round '+stage+' rate='+q[7]);
   if(stage<3){q=await until(v=>v&&v[11]===stage+1&&v[12]>0,'rest');pass(q[5]!==3,'practice rest '+stage)}
  }
  await until(v=>!v&&!playing&&!round&&loopA===-1,'finish');
  pass(true,'finite practice stops');
  send('select',{id:'d0',queue:['d0','d1','d2']});await sleep(420);Android.qaStart();Android.qaRange(300);
  await until(v=>v&&v[1]>v[2],'queue setup');send('next');
  await until(v=>!v&&id==='d1'&&playing&&loopA===-1,'next');
  pass(true,'skip drops loop');send('prev');await until(()=>id==='d0'&&playing,'previous');
  Android.qaRange(20000);send('next');await until(v=>!v&&id==='d1','cancel decode');await sleep(800);
  pass(!read()&&id==='d1'&&playing,'cancel in-flight decode on skip');
  send('speed',{value:1});await sleep(350);send('loop',{a:1000,b:34000});await sleep(500);
  let long=await until(v=>v&&v[15]&&v[1]>0,'stream launch');
  pass(loopA===1000&&loopB===34000&&playing&&long[4]<long[2]/10&&long[2]===727650,'long loop uses bounded queue');
  send('seek',{value:33125});await until(v=>v&&v[15]&&Android.qaNow()>33000,'late seek');
  await until(v=>v&&v[15]&&Android.qaNow()<2600&&v[1]>22050,'stream wrap');
  pass(read()[16]===0&&playing,'long loop wraps without underrun');
  send('pause');await until(v=>!v&&!playing,'pause stream');let frozen=Android.qaNow();await sleep(200);
  pass(frozen===Android.qaNow()&&frozen===Android.qaPublished(),'pause long loop freezes source position');
  send('speed',{value:1.5});send('play');await until(v=>v&&v[15]&&v[1]>0&&v[7]===1.5,'resume stream');
  pass(Android.qaNow()>=frozen&&Android.qaNow()<frozen+2000,'resume long at new speed');
  send('speed',{value:1});
  send('practice',{id,a:0,b:1000,speed:1,repeat:0});
  await until(v=>v&&v[1]>v[2],'practice preset');
  pass(read()[9]===0&&playing,'A at zero and saved practice');
  send('pause');await until(()=>!playing,'pause preset');
  send('seek',{value:427});await sleep(160);
  Android.qaStop();await sleep(250);Android.qaStart();
  await until(v=>v&&v[5]===3,'reload');
  pass(Math.abs(read()[6]/read()[3]*1000-427)<2,'resume saved offset after service stop');
  send('loop');await until(v=>!v&&loopA<0,'clear preset');
  send('train',{id,a:1200,b:1650,base:100,count:5,lead:0,gap:1,step:0});
  await until(v=>v&&v[11]===2&&v[12]>0,'rest before cancel');
  send('endPractice');await sleep(1300);
  pass(!read()&&!playing&&!round&&loopA===-1,'cancelled rest does not restart');

  send('speed',{value:1});
  Android.qaRange(300);Android.qaStart();await until(v=>v&&v[1]>v[2]&&playing,'short loop');
  pass($('loopText').textContent.replace(/\s+/g,' ')==='A 0:02.000 – B 0:02.300','millisecond label '+$('loopText').textContent);
  for(let i=0;i<4;i++){
    await sleep([137,209,318,451][i]);send('pause');await until(v=>v&&v[5]===2&&!playing,'paused');
    const anchor=Android.qaPublished();await sleep(210);
    pass(anchor===Android.qaNow()&&anchor>=2000&&anchor<2300,'frozen head matches session #'+i+' '+anchor);
    send('loop');await until(v=>!v&&loopA===-1,'exit paused');await sleep(270);
    pass(Math.abs(Android.qaNow()-anchor)<=1&&Android.qaPublished()===Android.qaNow(),'paused release #'+i+' '+anchor+' to '+Android.qaNow());
    Android.qaRange(300);Android.qaStart();await until(v=>v&&v[1]>v[2]&&playing,'restart');
  }
  send('pause');await until(v=>v&&v[5]===2&&!playing,'pause resume');
  const anchor=Android.qaNow();await sleep(260);send('play');await until(v=>v&&v[5]===3&&playing,'resumed');
  pass(Math.abs(read()[6]*1000/read()[3]-(anchor-2000))<1,'resume uses frozen offset');
  send('pause');await until(v=>v&&v[5]===2&&!playing,'pause transport');
  for(const target of [2000,2299,2300,1999,3014]){
    Android.qaRange(300);await until(v=>v&&loopA===2000,'arm transport');await sleep(130);
    Android.qaTransport(target);await sleep(420);
    const inside=target>=2000&&target<2300;
    pass((!!read()===inside)&&loopA===(inside?2000:-1)&&Math.abs(Android.qaNow()-target)<=1&&!playing,'session seek '+target+' actual='+Android.qaNow()+' a='+loopA);
  }
  Android.qaRange(300);await until(v=>v&&loopA===2000,'arm app');send('seek',{value:3014});await sleep(430);
  pass(!read()&&loopA===-1&&Math.abs(Android.qaNow()-3014)<=1,'app seek outside');
  Android.qaRange(300);Android.qaStart();await until(v=>v&&v[1]>v[2]&&playing,'active seek');Android.qaTransport(3110);
  await sleep(500);pass(!read()&&playing&&loopA===-1&&Android.qaNow()>3110,'active session seek continues');
  send('loop',{a:2000,b:35000});await sleep(380);Android.qaTransport(1000);await sleep(450);
  pass(playing&&loopA===-1&&Android.qaNow()<2000,'long stream seek clears');
  send('pause');await sleep(250);
  const plays=Android.qaPlays();let prevSession=Android.qaOutput();
  for(const rate of [1.5,1,1.25,1]){
    send('speed',{value:rate});await sleep(180);
    const oldAt=Android.qaNow();
    if(!playing)send('play');
    await until(()=>playing&&Android.qaOutput()>0&&Android.qaRate()===rate&&Android.qaNow()>oldAt+65,'rate change '+rate);
    const now=Android.qaNow(),session=Android.qaOutput();
    pass(session!==prevSession&&now-oldAt<1600&&Android.qaPlays()===plays,'fresh normal player x'+rate+' keeps position/count '+oldAt+' to '+now);
    prevSession=session;
    if(rate===1.5||rate===1) {send('pause');await until(()=>!playing,'pause normal');await sleep(150)}
  }
  Android.qaStop();log('DONE')
 }catch(e){Android.qaStop();log('FAIL '+e.message+' '+e.stack)}
})();


