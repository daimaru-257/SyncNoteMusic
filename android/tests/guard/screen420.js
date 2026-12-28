{
 const env420=visible=>window.receive('environment',{visible,level:80,saver:false,animationsOff:false});
 const line=n=>$('lines').children[n],y=n=>line(n).getBoundingClientRect().top;
 const move=async n=>{data.playing=false;data.at=n*4000+1050;window.receive('state',{...data});await sleep(150)};
 const layers=Array.from({length:18},(_,i)=>'['+String(Math.floor((i*4+1)/60)).padStart(2,'0')+':'+String((i*4+1)%60).padStart(2,'0')+']見本 '+i+'||미혼 '+i+'||예시 '+i).join('\n');
 Object.assign(prefs,{editorLayout:false,split:false,transitions:'off',fontsize:20,layerView:{lead:0,mask:7}});
 env420(true);applyPrefs();closeSheet();chooseView('player');changeMode('lyric');
 lyricStyles[id]={size:20,align:'center'};applySongStyle();loadLyrics(layers,0);await move(4);await sleep(480);
 const style=n=>getComputedStyle(line(n)),top=y(4);
 const check=name=>{
  ok(style(4).fontSize==='20px'&&style(4).fontWeight==='800'&&style(4).scale==='1',name+' main metrics');
  ok(style(3).fontFamily===style(4).fontFamily&&style(3).fontSize===style(4).fontSize&&style(3).fontWeight===style(4).fontWeight&&style(3).scale==='1',name+' stable inactive font');
  ok([...line(4).querySelectorAll('small')].map(el=>getComputedStyle(el).fontWeight).join(',')==='600,500',name+' second and third weights');
 };
 check('portrait');
 const root=$('lines');root.dispatchEvent(new WheelEvent('wheel',{deltaY:-84}));root.scrollTop-=84;
 ok(Math.abs(y(4)-top)>70,'displaced before suspend');env420(false);env420(true);await sleep(240);
 ok(!hold&&active===4&&Math.abs(y(4)-top)<2,'resume at paused timestamp');
 await move(0);ok(Math.abs(y(0)-top)<2,'first line anchored');await move(17);ok(Math.abs(y(17)-top)<2,'last line anchored');
 await move(4);await snap('landscape');check('landscape');await snap('default419');check('portrait again');
 loadLyrics(source,0);await move(4);const word=line(4).querySelector('[data-start]'),ws=getComputedStyle(word);
 ok(ws.fontWeight===style(4).fontWeight&&ws.transform==='none'&&ws.fontFamily===style(4).fontFamily,'word sync stable');
 lyricStyles[id]={size:25,align:'left'};applySongStyle();await sleep(240);ok(style(4).fontSize==='25px'&&root.dataset.align==='left','per-track override');
