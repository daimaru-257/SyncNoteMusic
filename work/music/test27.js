async function verifySearch27(){
 const initialPosition=msNow(),track=nowTrack,original=doc.raw,wasMuted=audio.muted;
 audio.muted=true;$('onlineMini').click();
 check($('online27').open&&!foundRows27.length&&!$('go27').disabled,'Search requires explicit submission');
 const canceled=searchLyrics27();cancelQuery27();await canceled;
 check(!choice27&&!foundRows27.length,'Ignore canceled response');
 await searchLyrics27();
 check(foundRows27.length===3&&choice27.data.rows.length===3&&doc.raw===original,'Timed lyrics preview preserves original');
 await snapshot('online27');await snapshot('tinyOnline27');
 check($('online27').scrollWidth<=$('online27').clientWidth+1,'Compact search fits');
 await snapshot('normal');
 $('try27').click();await wait(230);check(!audio.paused&&msNow()<2400,'Listen at first timestamp');
 $('try27').click();check(audio.paused&&msNow()===initialPosition,'Restore clock after preview');
 $('timed27').click();check($('choices27').children.length===1,'Filter synchronized lyrics');
 $('timed27').click();$('choices27').children[1].click();
 check(!$('apply27').disabled&&$('try27').hidden&&!choice27.data&&choice27.plainLyrics,'Plain lyrics use tap editor');
 $('choices27').children[2].click();check($('apply27').disabled,'Instrumental result guard');
 $('choices27').children[0].click();$('apply27').click();await wait(100);
 check(dirty&&doc.rows.length===3&&mode==='edit'&&timing(0)===2000,'Online lyrics become unsaved draft');
 await choose(track,false,17750,true);audio.muted=wasMuted;switchTo('library');
 check(!dirty&&doc.raw===original,'Original lyrics preserved until explicit save');
}
async function waitForShare27(){
 for(let i=0;i<150&&syncBusy27;i++)await wait(25);
 if(syncBusy27)throw Error('Device timeout');
}
async function verifyDevices27(){
 const t=nowTrack;
 check(t.portable?.length===44,'Portable library key');
 likes.add(t.id);playlists=[{name:'저녁 산책',ids:[t.id]}];offset(120);seek(1350);
 const state=capture27(),raw=JSON.stringify(state);
 check(!raw.includes(t.id)&&!raw.includes(t.folder)&&!raw.includes(t.filename)&&!raw.includes('시작'),'No local path, ID, audio name or lyrics in transfer');
 const moved={...t,id:'other-pc',folder:'new'};
 const restored=decodeTransfer27(raw,[moved]);
 check(restored.position.track===moved&&restored.likes[0]==='other-pc'&&restored.lists[0].ids[0]==='other-pc','Map moved library to local IDs');
 const ambiguous=decodeTransfer27(raw,[moved,t]);
 check(ambiguous.missed===1&&!ambiguous.position&&!ambiguous.likes.length,'Skip ambiguous file');
 check(decodeTransfer27(raw,[]).missed===1,'Skip missing file');
 const dupe=mergeLists27([{name:'저녁 산책',ids:['another']}],restored.lists);
 check(dupe[0].name==='저녁 산책 (2)'&&!mergeLists27([...dupe,{name:'저녁 산책',ids:['another']}],restored.lists).length,'Non-destructive repeatable playlist merge');
 let invalid=false;try{decodeTransfer27(JSON.stringify({...state,offsets:[[t.portable,99999999]]}))}catch{invalid=true}
 check(invalid,'Reject invalid shift before import');
 $('devicesOpen').click();await waitForShare27();$('pick27').click();await waitForShare27();
 show('folder27','공유 폴더  /  SyncNote');
 check(!pulling27&&!!share27.root&&!$('automatic27').checked,'Manual sync default');
 $('likes27').click();check(!Object.hasOwn(selection27(state),'likes'),'Opt out of favorites');$('likes27').click();
 $('transfer27').click();await waitForShare27();
 check($('syncStatus27').textContent.includes('보내기 완료'),'Native folder export');
 $('automatic27').click();await waitForShare27();
 const lastSent=stamp27;
 stamp27=0;await autoPublish27();check(stamp27===0,'Skip automatic sharing while paused');
 const oldMute=audio.muted;audio.muted=true;await audio.play();await autoPublish27();audio.pause();audio.muted=oldMute;
 check(stamp27>=lastSent&&stamp27>0,'Repeat automatic folder publish while playing');
 $('automatic27').click();seek(1350);$('transfer27').click();await waitForShare27();
 await snapshot('send27');
 await linkCall('copyTest');
 likes.delete(t.id);playlists=[];offset(-80);seek(0);
 $('pullTab27').click();await waitForShare27();
 check(import27?.matched===1&&import27?.position?.ms===1350,'Read second device file');
 await snapshot('receive27');
 check($('transfer27').getBoundingClientRect().bottom<innerHeight,'Import action in standard viewport');await snapshot('tinyReceive27');
 check($('devices27').scrollWidth<=$('devices27').clientWidth+1,'Compact device controls fit');
 await snapshot('normal');
 $('transfer27').click();await waitForShare27();
 check(msNow()===1350&&audio.paused&&likes.has(t.id)&&playlists.length===1,'Restore queue and paused position');
 check(delta===-80,'Existing local offset protected');
 $('overwrite27').click();$('transfer27').click();await waitForShare27();
 check(delta===120&&playlists.length===1,'Explicit shift import and deduplication');
 let denied=false;try{await linkCall('read',{device:'../bad'})}catch{denied=true}
 check(denied,'Reject invalid device identifier');
 $('unlink27').click();await waitForShare27();check(!share27.root&&$('exchange27').hidden,'Disconnect shared folder');
 $('devices27').close();likes.delete(t.id);storePref('likes',[...likes]);playlists=[];saveLists();offset(0);seek(1140);
}
