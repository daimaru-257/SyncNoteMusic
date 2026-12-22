async function desktopTest28(){
 const plan=restorePlan28({ordered:['lost','demo1','demo0'],base:['demo0','demo1'],current:'demo0',position:2000},demos);
 check(plan.order[0]===demos[1]&&plan.base[0]===demos[0]&&plan.position===2000,'Restore queue skips unavailable tracks');
 check(!restorePlan28({ordered:['lost'],current:'lost',base:[]},demos),'Missing last track fallback');
 check(!motionAllowed28()||!!document.querySelector('.primaryVerse .sweep28'),'Word progress fill');
 const ready=new Promise(resolve=>{
  const listener=e=>{if(e.data?.type==='deskCheck'){bridge.removeEventListener('message',listener);resolve(e.data.ok)}};
  bridge.addEventListener('message',listener);setTimeout(()=>resolve(false),3000);
 });
 openSettings28();$('mini28').click();$('overlay28').click();
 check(await ready,'Native mini player desktop lyrics and tray menu');
 await snapshot('desktop28');
 $('lockText28').click();check(desktop28.lockText,'Overlay lock control');$('lockText28').click();
 $('overlay28').click();$('mini28').click();
 selectPanel28('upgrade28');await snapshot('updates28');$('prefs28').close();
}
async function fileTest28(){
 const t=nowTrack,key=t.id;
 seek(1140);saveSession28(true);
 check(getPref('session28',{}).position===1140,'Persist last playback time');
 await snapshotPrefs28();const backups=await native28('settingsHistory');
 check(backups.length>0,'Library configuration snapshot');
 const old=await native28('restoreSettings',{name:backups[0].name,content:JSON.stringify(collectSettings28())});
 check(JSON.parse(old).likes===collectSettings28().likes,'Restore settings and library paths');
 await native28('backupTest',{key});
 const versions=await native28('versions',{key});
 const original=await native28('lyrics',{key,name:versions.lyrics[0].name});
 check(new TextDecoder().decode(Uint8Array.from(atob(original),c=>c.charCodeAt(0))).includes('우리의 여름이'),'Backed up lyrics are readable');
 dirty=true;delta=50;await backupDraft28();
 const changes28=await native28('versions',{key});
 const draft28=await native28('lyrics',{key,name:changes28.lyrics[0].name});
 check(new TextDecoder().decode(Uint8Array.from(atob(draft28),c=>c.charCodeAt(0))).includes('[00:01.05]'),'Recover unsaved lyric adjustment');
 dirty=false;delta=0;render(true);
 const before=await native28('tag',{key});check(!before.title,'Read untagged WAV');
 const cover=await native28('picture',{key});check(cover.startsWith('data:image/png'),'Select embed picture');
 const changes={title:'여름의 끝',artist:'서하',album:'우리의 계절',albumArtist:'서하',genre:'팝',number:3,art:true,ids:[key]};
 const first=await native28('write',changes);
 if(first.failed.length)throw Error(first.failed[0]);
 for(let i=0;i<100&&nowTrack.title!==changes.title;i++)await wait(35);
 const read=await native28('tag',{key});
 check(read.title===changes.title&&read.genre==='팝'&&read.number===3&&read.artist==='서하','Write and reopen title artist genre track');
 check(nowTrack.title===changes.title&&nowTrack.album==='우리의 계절','Refresh metadata without losing playback');
 check((await native28('export',{key}))>0,'Export album cover');
 await openTag28([nowTrack]);await snapshot('tag28');$('tag28').close();
 openSettings28('backup28');await wait(150);await snapshot('backup28');$('prefs28').close();
 const entries=await native28('versions',{key});
 check(entries.audio.length>0,'Automatic backup before tag changes');
 const restored=await native28('undoTag',{ids:[key],name:entries.audio[0].name});
 if(restored.failed.length)throw Error(restored.failed[0]);
 for(let i=0;i<100&&nowTrack.title!==t.title;i++)await wait(35);
 check(nowTrack.title===t.title&&(await native28('tag',{key})).title===before.title,'Restore original WAV file');
 const wav=await asFile('/music/'+key,t.filename);
 check(wav.size===352844,'Original audio byte count after restoration');
 const bytes=new Uint8Array(await wav.arrayBuffer());
 check(Array.from(bytes.slice(44,4044)).every((v,i)=>{const a=Math.trunc(Math.sin(440*Math.PI*2*Math.floor(i/2)/44100)*4000);return ((a>>(i%2*8))&255)===v}),'Restored PCM sample check');
 seek(1140);
}
