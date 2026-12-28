{
 const field=$('backdrop'),pan=()=>field.getAnimations().filter(a=>a.effect.getTiming().iterations===Infinity);
 const env=(visible=true,saver=false,animationsOff=false,level=80)=>window.receive('environment',{visible,level,saver,animationsOff,plugged:false});
 const state=playing=>{data.playing=playing;data.at=5100;window.receive('state',{...data})};
 const savedBudget=lyricBudgetLimited;lyricBudgetLimited=()=>false;
 Object.assign(prefs,{split:false,editorLayout:false,hideTransport:true,backgroundMotion:'auto',autoEco:20,idleMotion:true,slowBackground:false,transitions:'normal'});
 env();applyPrefs();closeSheet();chooseView('player');changeMode('lyric');loadLyrics(source,0);
 state(true);await sleep(430);
 ok(pan().length===1&&pan()[0].playState==='running','one continuous lyric layer');
 const first=pan()[0];const t=first.currentTime;await sleep(85);ok(first.currentTime>t,'transform advances');
 for(const ms of [12000,24000]){
  first.currentTime=ms;await sleep(40);
  const box=field.getBoundingClientRect();
  ok(box.top===0&&Math.abs(box.left)<.1&&box.bottom>=innerHeight-1&&box.right>=innerWidth-1,'pinned canvas at '+ms);
 }
 env();env();state(true);ok(pan().length===1&&pan()[0]===first,'no restart on repeated state');
 state(false);await sleep(150);ok(first.playState==='paused','pause freezes compositor');
 state(true);ok(pan()[0]===first&&first.playState==='running','resume reuses timeline');
 env(false);ok(!pan().length,'home stops drift');
 env();ok(pan().length===1,'foreground recovers');
 env(true,true);ok(!pan().length,'power saver stops drift');
 env(true,false,true);ok(!pan().length,'system animations off');
 env(true,false,false,10);ok(!pan().length,'automatic economy');
 env();prefs.slowBackground=true;applyPrefs();ok(pan()[0].playbackRate<1,'slow motion preference');
 for(const value of ['eco','off']){prefs.backgroundMotion=value;applyPrefs();ok(!pan().length,value+' background')}
 prefs.backgroundMotion='auto';prefs.transitions='off';applyPrefs();ok(!pan().length,'in-app animations off');
 prefs.transitions='normal';applyPrefs();loadLyrics('',0);ok(!pan().length,'no lines stops drift');
 loadLyrics(source,0);ok(pan().length===1,'reload lyrics');
 lyricBudgetLimited=()=>true;env();ok(!pan().length,'under load stops compositor drift');
 lyricBudgetLimited=()=>false;env();changeMode('cover');ok(!pan().length,'cover stops drift');
 changeMode('lyric');await sleep(200);ok(pan().length===1,'lyrics reopen without leaked animations');
 chooseView('library');await sleep(500);ok(!pan().length,'library suspends drift');
 lyricBudgetLimited=savedBudget;

