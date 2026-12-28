;(async function settingsProbe(){
 const trial422=Android.trial();
 if(trial422!=='setup')return;
 const wait=ms=>new Promise(r=>setTimeout(r,ms)),log=m=>Android.report('SET '+m);
 try{
 for(let i=0;i<190&&!(backupReady&&loaded&&song);i++)await wait(100);
 if(!loaded)throw Error('startup');
 Android.import420();for(let i=0;i<160&&tracks.filter(t=>!isDemo(t)).length<2;i++)await wait(100);await wait(450);
 settings();
 await wait(460);
 const box=$('content'),q=k=>box.querySelector('[data-setting="'+k+'"]');
 const bounds=b=>{const {x,y,width,height}=b.getBoundingClientRect();return [x,y,width,height].map(Math.round)};
 log(JSON.stringify({view:[innerWidth,innerHeight],header:bounds($('sheetTitle')),first:bounds(q('add')),theme:bounds(q('theme')),screen:bounds(q('screen')),items:box.querySelectorAll('button').length,scroll:box.scrollHeight}));
 const check=(v,key)=>{if(!v)throw Error(key);log('PASS '+key)};
 check(box.scrollWidth===box.clientWidth&&box.querySelectorAll('button').length>=30,'menu');
 const on=b=>b.getAttribute('aria-checked')==='true';
 for(const key of ['unplug','screen','level','contrast']){
   const b=q(key),prev=on(b);b.click();await wait(40);
   const saved=key==='level'?pref('audioPrefs',{}).level:pref('prefs',{})[({unplug:'pauseUnplug',contrast:'moreContrast'})[key]||key];
   check(on(b)!==prev&&saved===!prev,key);b.click();check(on(b)===prev,key+' restore')
 }
 for(const key of ['theme','size','fade']){
   box.scrollTop=q(key).offsetTop-150;const y=box.scrollTop;
   q(key).click();await wait(300);
   const old=box.querySelector('[aria-checked=true]'),next=q('choice-'+({theme:'dark',size:32,fade:6})[key]);
   next.click();await wait(150);
   check(on(next)&&(key==='theme'?document.body.classList.contains('dark'):key==='size'?prefs.fontsize===32:soundSettings.fade===6),key+' choice');
   if(key==='theme')log('DARK');
   old.click();await wait(120);
   if(key==='size')$('close').click();else window.goBack();
   await wait(320);check(sheetType==='settingsPage'&&Math.abs(box.scrollTop-y)<2,key+' back');
 }
 for(const key of ['sound','add','library','organize','playlists','route','motion','art','lyrics','layers','gestures','tabs','categories','pins','charts','history','drafts','audit','backup','health','updates']){
   q(key).click();await wait(key==='health'?650:320);
   check(sheetType!=='settingsPage'&&$('shade').classList.contains('settingView')&&box.children.length>0,key+' opens '+sheetType);
   window.goBack();await wait(110);check(sheetType==='settingsPage',key+' back')
 }
 window.goBack();check($('shade').hidden&&!$('shade').classList.contains('settingView'),'dismiss');
 settings();q('layout').click();await wait(420);check(!musicLayout()&&$('shade').hidden,'editor');settings();q('layout').click();await wait(420);check(musicLayout()&&$('shade').hidden,'music');settings();Android.orient420(true);await wait(1450);
 check(innerWidth>innerHeight&&box.scrollWidth===box.clientWidth,'landscape');
 Android.orient420(false);await wait(1050);
 check(innerWidth<innerHeight&&box.scrollWidth===box.clientWidth,'portrait');
 box.scrollTop=0;log('DONE');
 }catch(e){log('FAIL '+e.stack)}
})();
