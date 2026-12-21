 if(!nowTrack)return;
 pendingLrc=exportLyrics(doc,delta);pendingKey=nowTrack.id;
 const base=(nowTrack.filename||trackName||'가사').replace(/\.[^.]+$/,'');
 send('save\n'+pendingKey+'\n'+base.replace(/[\r\n]/g,'_')+'_sync.lrc\n'+pendingLrc);
});
on('help',()=>$('guide').showModal());
