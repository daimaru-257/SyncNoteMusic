// Queue and playback transitions. Track decoding is injectable for stale-request tests.
function createLoader40(load,prepare,release){
 return async function(t,current){
  const pack=await load(t);
  if(!current())return null;
  const slot=await prepare(pack,current);
  if(!current()){release(slot.el,slot.src);return null}
  return slot;
 };
}
const nextSlot40=createLoader40((...args)=>loadTrack(...args),(...args)=>preparePack(...args),(...args)=>releasePlayer(...args));
async function choose(t,autoplay=true,initial=0,force=false){
 if(!t||stage31||$('lab30').open||beat||$('syncMaker').open||(!force&&!confirmReplace()))return false;
 const job=++serial;audio.pause();finishFade();dropWarm();pendingPlay=false;
 try{
   const slot=await nextSlot40(t,()=>job===serial);if(!slot)return false;
   installSlot(slot,initial);
   if(autoplay)audio.play().catch(e=>{if(job===serial&&e.name!=='AbortError')toast('재생 버튼을 눌러 주세요.')});
   return true;
 }catch(e){toast(e.message);return false}
}
function changeQueue(items,first){
 if(cue35&&!cue35.busy)endCue35();
 orderHistory.length=0;
 dropWarm();
 queue=items.length?[...items]:songs.slice();
 deck=queue.slice();
 if(shuffle){
  for(let i=deck.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
  if(player34.smart)deck=smartDeck34(deck,first);
  if(first){deck=deck.filter(x=>x.id!==first.id);deck.unshift(first)}
 }
 step=Math.max(0,deck.findIndex(x=>x.id===first?.id));
 syncOpenQueue();
}
async function playItem(t,items){
 if(live(t)){changeQueue(items,t);toggle();return}
 if(await choose(t))changeQueue(items,t);
}
async function skip(by,ended=false){
 if(stage31||beat||$('syncMaker').open)return;
 if(cueSkip35(by,ended))return;
 if(!deck.length)return;
 if(ended&&!canAdvance()){render(true);return}
 if(ended&&repeatMode===2){seek(0);start();return}
 let i=step+by;
 if(i>=deck.length&&ended&&repeatMode===0){render(true);return}
 i=(i+deck.length)%deck.length;
 if(live(deck[i])){seek(0);start();return}
 if(ended&&dirty){toast('이 곡의 가사를 저장한 뒤 다음 곡을 재생하세요.');return}
 if(await choose(deck[i]))step=i;
}
