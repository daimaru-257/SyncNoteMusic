function benchLibrary32(){
 const saved=songs;
 const fake=Array.from({length:3000},(_,i)=>({...demos[i%6],id:'bench'+i,number:i,title:'하늘을 걷다 '+i,album:'감상 '+i,date:i}));
 songs=fake;
 const bench=(kind,action)=>{
  const runs=[];
  for(let i=0;i<3;i++){
   const t=performance.now();action(i);const height=$('shelf').scrollHeight;
   runs.push({ms:Math.round((performance.now()-t)*10)/10,entries:$('shelf').querySelectorAll('.entry').length,rows:listing.length,height});
  }
  send('log:bench32 '+kind+' '+JSON.stringify(runs));
 };
 bench('songs',()=>showPage('songs'));
 bench('search',i=>{$('search').value=['하늘','하늘을','걷다'][i];fill()});
 bench('albums',()=>showPage('albums'));
 songs=saved;showPage('albums');
}
async function testHub32(){
 benchLibrary32();
 const original=songs,originalDeck=deck,originalQueue=queue,index=step;
 songs=Array.from({length:3200},(_,i)=>({...demos[i%6],date:4000-i,id:'local'+i,title:'여름의 끝 '+i,album:'음악 '+i}));
 showPage('songs');
 const box=$('shelf');
 check(listing.length===3200&&box.querySelectorAll('.entry').length<80,'Large library bounded list');
 const mix=dailyMix32(songs);
 check(mix.length===30&&new Set(mix).size===30&&dailyMix32(songs).every((t,i)=>mix[i]===t),'Daily local mix stable and unique');
 const last=jumpRow32(box,3199,true);
 check(last.textContent.includes('3199')&&box.scrollTop>100000,'Jump to last song in large library');
 $('search').value='ㅅㅎ ㅇㄹㅇㄲ';fill();jumpRow32(box,0);
 check(listing.length===534&&listing[0].artist==='서하','Korean initial and artist search');
 showPage('albums');
 const finalCard=jumpRow32(box,3199,true);
 check(finalCard.textContent.includes('3199')&&box.querySelectorAll('.entry').length<120,'Large album grid final row');
 await wait(100);await snapshot('virtual32');
 check(finalCard.getBoundingClientRect().bottom<=box.getBoundingClientRect().bottom+1,'Final album visible');
 await openSuite31(2);await wait(70);
 check($('pick31Rows').querySelectorAll('.item31').length<80&&jumpRow32($('pick31Rows'),3199,true)?.textContent.includes('3199'),'Virtual album picker reaches end');
 closeSuite31();await wait(50);
 deck=songs.slice();queue=deck.slice().reverse();step=2186;deck[step]=nowTrack;queue[queue.length-1-step]=nowTrack;
 openQueue();await wait(100);
 check($('queueRows').querySelector('.qCurrent')?.dataset.pos32==='2186','Queue opens on current item');
 moveQueued(2185,2184);check(deck[2184]===songs[2185],'Large queue reorder');
 $('queueDialog').close();await wait(40);
 const testState={current:nowTrack.id,position:12345,shuffle:false,repeat:0};
 writeSession32(testState);const key=sessionKey32;
 writeSession32({...testState,position:22345});
 const plan=restorePlan28(expandSession32(getPref('session28',null)),deck);
 check(sessionKey32===key&&plan.position===22345&&plan.order[2184]===songs[2185]&&plan.order.length===deck.length,'Restore compact queue and update only clock');
 clearOrder32();localStorage.removeItem('session28');
 orderHistory.length=0;songs=original;deck=originalDeck;queue=originalQueue;step=index;showPage('home');await wait(90);
 check(!$('home32').hidden&&$('homePlay32')&&$('home32').querySelectorAll('.picks32 button').length===4,'Library home');
 const previous=$('home32').querySelector('.heroInfo32>div').textContent;
 $('home32').querySelector('.heroActions32 button:last-child').click();
 check(mixVersion32>0&&previous.length>0,'Reshuffle daily mix');
 await snapshot('home32');await snapshot('tinyHome32');await snapshot('normal');
 $('settings').click();await snapshot('hub32');
 check(!$('startHome32').hidden&&$('prefs').open,'Settings hub');
 prefPage32(3);await snapshot('tinyHub32');check($('prefs').scrollWidth<=$('prefs').clientWidth+1,'Narrow settings tabs fit');
 $('prefs').close();prefPage32(0);
 openFinder32();$('term32').value='ㅅㅋ';find32();check($('results32').textContent.includes('싱크 스튜디오'),'Quick commands by Korean initial');
 await snapshot('tinyFind32');await snapshot('normal');
 $('term32').value='가사';find32();await snapshot('finder32');
 $('term32').value='현재 곡';find32();$('results32').querySelector('button').click();
 check(page==='songs'&&!$('finder32').open&&document.activeElement.classList.contains('entryMain'),'Locate current track');
 showPage('albums');seek(17750);
}
