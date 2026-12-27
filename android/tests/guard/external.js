(async()=>{
 const log=x=>Android.qaLog(x);
 const wait=async f=>{for(let i=0;i<480;i++){if(f())return;await new Promise(r=>setTimeout(r,50))}throw Error('timeout '+id+' '+playing+' '+tracks.length+' '+$('toast').textContent)};
 try{
 const local=()=>tracks.filter(t=>!isDemo(t));await wait(()=>playing&&song&&!isDemo(song)&&Android.qaNow()>0);
 const first=id;if(local().length!==1||!song.temporary)throw Error('not temporary');
 log('PASS 220-01 external ACTION_VIEW temporary permission and advancing playback');
 let updated=false;const receive=window.receive;window.receive=(type,msg)=>{receive(type,msg);if(type==='catalog')updated=true};
 Android.qaReadd();await wait(()=>updated);
 if(local().length!==1||id!==first||!playing||song.temporary||queue.filter(k=>k===first).length!==1)throw Error('after add '+id+' '+song.temporary+' '+playing+' '+local().length+' '+queue.length);
 log('PASS 220-02 re-add via audio picker result retains one track and persistent permission');
 Android.qaStop();log('DONE')
 }catch(e){Android.qaStop();log('FAIL '+e.message+' '+e.stack)}
})();
