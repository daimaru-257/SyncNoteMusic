let testing=false,resumeShot,probeReady;
const wait=ms=>new Promise(res=>setTimeout(res,ms));
function check(ok,label){if(!ok)throw Error(label);send('log:'+label+' OK')}
function snapshot(n){return new Promise(r=>{resumeShot=r;send('snap:'+n)})}
async function untilReady(){
 for(let i=0;i<120;i++){if(duration>0&&audio.readyState>=2)return;await wait(40)}
 throw Error('Media timeout '+audio.error?.message);
}
async function doTest(){
 testing=true;useCollection(true);
 await untilReady();
 check(duration===82000&&at===4&&$('current').textContent==='우리의 여름이 저물어','Demo');
 check($('shelf').childElementCount===6,'Library');
 const artTest=new Image();artTest.src='/albums.png';await artTest.decode();check(artTest.width>=1500,'Cover assets');
 await snapshot('library');
 switchTo('now');await snapshot('now');
 switchTo('focus');await snapshot('focus');
 switchTo('edit');await snapshot('edit');
 check(msNow()===17750,'Mode handoff');
 const pcm=await new OfflineAudioContext(1,1,22050).decodeAudioData(await generated.audio.arrayBuffer());
 check(pcm.duration===82&&pcm.getChannelData(0).some(v=>v>.1),'Demo waveform');
 audio.muted=true;
 try{
  await audio.play();await wait(400);audio.pause();check(msNow()>17800,'Muted playback clock');
 }catch(e){if(e.name!=='NotAllowedError')throw e;send('log:Playback requires a user click')}
 audio.muted=false;
 switchTo('library');applyTheme('dark');await snapshot('compact');
 applyTheme('light');switchTo('focus');await snapshot('narrow');
 switchTo('library');await snapshot('normal');
 $('search').value='잔향';fill();check(listing.length===1,'Search');
 $('search').value='';showPage('songs');
 await snapshot('tracks');
 heart(nowTrack);showPage('favs');check(listing.some(t=>t.id===nowTrack.id),'Favorites');heart(nowTrack);
 playlists=[{name:'모음',ids:['demo3','demo1']}];showPage(0);
 check(listing.length===2&&listing[0].id==='demo3','Ordered playlist');playlists=[];showPage('albums');
 changeQueue(demos,demos[0]);openQueue();check($('sheetBody').children.length===6,'Queue');$('sheet').close();
 $('shuffle').click();check(deck.length===6&&deck[0].id==='demo0','Shuffle');$('shuffle').click();
 $('repeatAll').click();check(repeatMode===1,'Repeat');$('repeatAll').click();$('repeatAll').click();
 await choose(demos[2],false);await untilReady();check(nowTrack.title==='파동','Switch track');
 await new Promise(res=>{probeReady=res;send('probe')});
 for(let i=0;i<120&&(!nowTrack||nowTrack.filename!=='음원 01.wav');i++)await wait(35);
 send('log:'+JSON.stringify({title:nowTrack?.title,filename:nowTrack?.filename,count:doc.rows.length,duration,tracks:localSongs.length,msg:$('toast').textContent}));
 await untilReady();check(nowTrack.filename==='음원 01.wav'&&duration===4000&&doc.rows.length===3,'Local folder audio + LRC');
 const art=new Image();art.src='/art/'+nowTrack.id;await art.decode();
 check(art.width===60,'Local artwork');
 seek(1140);await wait(150);check(at===1&&$('current').textContent==='우리의 여름이 저물어','Seek & lyrics');
 openLine(2);$('more').click();$('update').click();check(timing(2)===2600,'Single line edit');
 switchTo('edit');$('later').click();check(timing(1)===1100,'Adjust');
 $('save').click();
}
bridge.addEventListener('message',e=>{
 if(e.data.type==='test')doTest().catch(err=>send('failed '+err.stack));
 if(e.data.type==='snapped')resumeShot?.();
 if(e.data.type==='catalog'&&testing)probeReady?.();
});
window.addEventListener('error',e=>{if(testing)send('failed '+e.message+' '+e.lineno)});
