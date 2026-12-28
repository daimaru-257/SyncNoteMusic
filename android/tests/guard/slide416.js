{
 const env=(saver=false,animationsOff=false,level=65,visible=true)=>window.receive('environment',{saver,animationsOff,level,plugged:false,visible});
 const sendTime=at=>{data.at=at;data.playing=true;window.receive('state',{...data})};
 const lines=$('lines'),y=n=>lines.children[n].getBoundingClientRect().top;
 const raw=Array.from({length:14},(_,i)=>'[00:'+String(i*4+1).padStart(2,'0')+']Line '+i+'||발음 '+i+'||번역 '+i).join('\n');
 Object.assign(prefs,{transitions:'normal',hideTransport:false,layerView:{lead:0,mask:7},backgroundMotion:'auto',autoEco:20});
 env();applyPrefs();closeSheet();chooseView('player');changeMode('lyric');loadLyrics(raw,0);sendTime(18450);await sleep(680);paint(true);await sleep(120);
 const move=async(name,n)=>{
  const anchor=y(n-1),before=y(n);sendTime(n*4000+1050);
  const lead=cascade.find(a=>a.effect.target===lines.children[n]);
  const timing=lead?.effect.getTiming(),start=y(n);
  log('MEASURE '+name+' '+JSON.stringify({anchor,before,start,count:cascade.length,duration:timing?.duration,delay:timing?.delay,active,quiet:quietMotion(),eco:backdrop.eco,underLoad:lyricBudgetLimited(),enabled:lyricSlideEnabled(),hidden:document.hidden,hold,seeking}));
  ok(lead&&cascade.length>1&&active===n,name+' real row animations');
  ok(Math.abs(start-before)<2,name+' continuous start');
  ok(cascade[0].effect.getTiming().delay<timing.delay,name+' previous line leads');
  const samples=[];
  for(let k=0;k<50&&lead.playState!=='finished';k++){
   await new Promise(r=>requestAnimationFrame(r));samples.push(y(n))
  }
  await sleep(150);
  log('MEASURE '+name+' '+samples.map(x=>x.toFixed(1)).join(' '));
  ok(samples.some(v=>v>anchor+2&&v<before-2),name+' intermediate frames');
  ok(samples.every((v,k)=>v>=anchor-2&&(!k||v<=samples[k-1]+1)),name+' no bounce');
  ok(Math.abs(y(n)-anchor)<2&&!cascade.length,name+' settles and releases');
  return timing.duration;
 };
 ok(lines.children[4].querySelectorAll('small').length===2,'three layers');
 // The two rendering paths require different assertions. First exercise
 // scroll animation at high load, then exercise full motion deterministically.
 const measuredBudget=lyricBudgetLimited;
 lyricBudgetLimited=()=>true;
 const origin=y(4),initial=y(5);sendTime(21050);
 ok(!cascade.length&&!lyricWipe&&active===5,'limited mode native scroll');
 const travel=[];
 for(let k=0;k<45;k++){
  await new Promise(r=>requestAnimationFrame(r));travel.push(y(5));
  if(Math.abs(travel.at(-1)-origin)<2)break;
 }
 log('REDUCED '+travel.join(' '));
 ok(travel.some(v=>v>origin+2&&v<initial-2),'native intermediate frame');
 ok(Math.abs(y(5)-origin)<2,'native scroll anchor');
 sendTime(25050);env(false,false,65,false);env();await sleep(420);
 ok(Math.abs(y(6)-origin)<2&&!hold,'background interrupts native scroll cleanly');
 lyricBudgetLimited=()=>false;
 sendTime(18450);paint(true);await sleep(250);
 const base=await move('normal',5);
 env(true);ok(quietMotion()&&$('player').classList.contains('noDepth'),'saver leaves expensive effects off');
 await move('power',6);
 env(false,false,10);ok(backdrop.eco,'automatic low power');
 await move('eco',7);
 env();prefs.transitions='fast';syncMotion();ok(await move('fast',8)<base,'fast duration');
 prefs.transitions='normal';syncMotion();sendTime(37100);await sleep(81);
 const from=y(10);sendTime(41100);ok(Math.abs(y(10)-from)<2,'rapid interruption carries visual position');
 env(true,true);ok(!cascade.length,'system animation off cancels');
 sendTime(45100);ok(!cascade.length,'system animation off');
 env();prefs.transitions='off';syncMotion();sendTime(49100);ok(!cascade.length,'explicit off');
 prefs.transitions='normal';syncMotion();seek(9200);ok(!cascade.length&&active===2,'seek immediate');
 sendTime(13100);env(false,false,66,false);ok(!cascade.length,'background cancel');
 env();sendTime(17100);hold=Date.now()+5000;stopCascade();const scroll=lines.scrollTop;sendTime(21100);
 ok(!cascade.length&&scroll===lines.scrollTop,'user scrolling wins');stopBrowsing();paint(true);
 lyricBudgetLimited=measuredBudget;
 loadLyrics(source,0);await sleep(150);seek(17250);fillWords(17250);
 ok(lines.children[4].querySelector('.singing')?.style.getPropertyValue('--fill')==='25.00%','word sync independent');
}



