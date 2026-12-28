{
 const rect418=el=>el.getBoundingClientRect(),xy=s=>rect418(document.querySelector(s)),lines=$('lines'),y=n=>rect418(lines.children[n]).top;
 const env418=(saver=false,animationsOff=false)=>window.receive('environment',{saver,animationsOff,level:98,plugged:true,visible:true});
 const albumTest={...seeds[0],demo:1,id:'d0',duration:282000,artist:'Rebecca',credit:'Rebecca',title:'NERVOUS BUT GLAMOROUS'};
 Object.assign(data,{id:'d0',at:52000,playing:false,queue:['d0'],duration:282000});
 window.receive('catalog',{tracks:[albumTest],state:{...data}});
 Object.assign(prefs,{transitions:'normal',editorLayout:false,split:false,hideTransport:false,backgroundMotion:'auto',layerView:{lead:0,mask:7}});
 env418();applyPrefs();closeSheet();chooseView('player');changeMode('cover');await sleep(900);
 const metrics=()=>Object.fromEntries(['#cover','#info','#title','#artist','#heart','#more','#seek','#quality','#play svg','#prev svg','#next svg','#lyricMode svg','#output svg','#queue svg'].map(k=>{const b=xy(k);return [k,[b.x,b.y,b.width,b.height,b.x+b.width/2,b.y+b.height/2].map(n=>Math.round(n*10)/10)]}));
 await snap('cover418');log('COVER '+JSON.stringify(metrics()));
 const now418=(at,running=true)=>{data.at=at;data.playing=running;window.receive('state',{...data})};
 const sample418=Array.from({length:14},(_,i)=>'[00:'+String(i*4+1).padStart(2,'0')+']Line '+(i+1)+'||발음 '+(i+1)+'||번역 '+(i+1)).join('\n');
 const frame418=()=>new Promise(resolve=>requestAnimationFrame(resolve));
 const measure418=async(n,act,label)=>{
  await frame418();const before=y(n),start=performance.now();act();const initial=y(n),cpu=performance.now()-start;
  const pts=[[0,initial]];while(pts.at(-1)[0]<540){await frame418();pts.push([performance.now()-start,y(n)])}
  const end=y(n),gaps=pts.slice(1).map(([t],i)=>t-pts[i][0]),steps=pts.slice(1).map(([,pos],i)=>Math.abs(pos-pts[i][1]));
  const info={label,active,before,initial,end,cpu:+cpu.toFixed(2),frames:pts.length,mid:pts.filter(([t,pos])=>pos>Math.min(before,end)+1&&pos<Math.max(before,end)-1).length,maxGap:Math.round(Math.max(...gaps)),maxStep:Math.round(Math.max(...steps))};
  log('MOVE '+JSON.stringify(info));return info
 };
 const main418=metrics(); changeMode('lyric');loadLyrics(sample418,0);now418(18200);await sleep(790);paint(true);await sleep(180);
 const first418=await measure418(5,()=>lines.children[5].click(),'tap');
 const auto418=[];for(let n=6;n<=9;n++)auto418.push(await measure418(n,()=>now418(n*4000+1010),'auto'+n));


// UPDATED CHECKS
 const smooth418=m=>m.mid>1&&Math.abs(m.before-m.initial)<2&&Math.abs(m.before-m.end)>50;
 ok(first418.active===5&&smooth418(first418),'Tap slides without a first-frame jump');
 ok(auto418.every((m,i)=>m.active===i+6&&smooth418(m)),'Automatic cues move smoothly from their current location');
 ok(main418['#cover'][2]===309&&Math.abs(main418['#cover'][1]-95)<3,'75% centered cover and top spacing');
 ok(Math.abs(main418['#info'][5]-531)<3&&Math.abs(main418['#seek'][5]-578)<3,'Track and progress positions');
 ok(Math.abs(main418['#play svg'][5]-694)<3&&Math.abs(main418['#queue svg'][5]-806)<3,'Transport and tool positions');
 const hit418=n=>lines.children[n].click();
 const reverse418=await measure418(8,()=>hit418(8),'reverse');
 ok(smooth418(reverse418)&&data.at===33000&&active===8,'Tap backwards seeks and animates');
 hit418(8);ok(!!lyricPress&&data.at===33000,'Current line responds to a tap');
 hit418(9);await sleep(72);const interrupted418=y(10);hit418(10);
 ok(Math.abs(y(10)-interrupted418)<3&&cascade.length>0,'Second tap keeps in-flight coordinates');
 await sleep(570);ok(active===10&&data.at===41000&&!cascade.length&&!lyricPress,'Quick taps finish on last request');
 now418(41000,false);hit418(9);ok(cascade.length&&!data.playing&&active===9,'Paused tap leaves playback paused');
 await sleep(570);lines.dispatchEvent(new WheelEvent('wheel',{deltaY:-243}));lines.scrollTop-=243;
 await sleep(80);hit418(7);ok(!hold&&!lines.classList.contains('browsing')&&active===7&&lyricPress,'Tap exits manual browsing');
 env418(true);hit418(8);ok(lyricPress&&cascade.length,'Saver keeps lyric movement');
 env418(true,true);hit418(9);ok(!cascade.length&&!lyricPress&&active===9,'OS animations off');
 env418();prefs.transitions='off';syncMotion();hit418(10);ok(!cascade.length&&!lyricPress&&active===10,'App animations off');
 prefs.transitions='normal';syncMotion();loadLyrics(sample418,120);now418(17150,false);paint(true);hit418(3);
 ok(data.at===13120&&active===3,'Per-song offset retained');
 await sleep(500);changeMode('cover');await sleep(590);
 for(const size of ['compact','listenPhone','y704Now418','landscape']){
   await snap(size);const bounds418=['#cover','#play svg','#seek','#queue svg'].map(xy);
   ok(bounds418.every(b=>b.width>0&&b.left>=-1&&b.right<=innerWidth+1&&b.top>=-1&&b.bottom<=innerHeight+1),size+' visible controls')
 }
