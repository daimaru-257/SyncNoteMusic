async function testLab30(){
 const example=[{start:1200,end:3100,text:'<00:01.20>바람 <00:02.00>& 빛 || baram || wind'}];
 for(const name of ['ttml','ass','yrc']){
  const content=write30(example,name,4000),d=read30(content,'example.'+name);
  check(d.rows[0]?.start===1200&&d.rows[0].end===3100&&d.rows[0].text===example[0].text,'Round trip '+name);
  check(await native28('export30',{name,content}),'Native export '+name);
 }
 const sample=read30('<tt><body><p begin="1.5s" dur="1s">안녕</p></body></tt>','a.ttml');
 check(sample.rows[0].end===2500,'TTML duration in seconds');
 const before=doc;doc=parseLyrics('[00:01]여름 || yeoreum || Summer');
 check(displayLines()[0].reading==='yeoreum'&&displayLines()[0].translation==='Summer','Three language layers');doc=before;
 const a=inspect30(demos[0],parseLyrics('[00:01]A\n[00:01]B\n[00:04]C'),0,3000);
 check(a.issues.length===2&&csv30([{...a,title:'=unsafe'}]).includes("'=unsafe"),'Duplicate and overrun, CSV formula escaping');
 await open30();
 check(!labPending30(),'Studio initially clean');
 check(lab30.buffers[0]?.sampleRate===44100,'Timeline decode and resample');
 const l=lab30;
 const canvas=$('wave30'),x=(17500-pan30())*zoom30();
 canvas.onpointerdown({offsetX:x,offsetY:canvas.clientHeight-10,clientX:x,target:canvas});
 canvas.onpointermove({clientX:x+zoom30()*250});canvas.onpointerup({});
 check(l.rows[4].start===17250,'Waveform block drag +250ms');history30(false);
 l.selected=new Set([3,4]);move30(100);check(l.rows[4].start===17100&&l.rows[4].text.includes('17.10')&&l.rows[3].start===l.initial[3].start+100,'Timeline multi-select and word correction');
 $('grid30').children[4].scrollIntoView({block:'center'});await snapshot('lab30');
 history30(false);check(l.rows===l.initial,'Timeline undo');history30(true);
 tab30(2);check($('diff30').children.length===2,'Compare timing differences');await snapshot('diff30');
 tab30(0);await snapshot('tinyLab30');
 check($('lab30').scrollWidth<=$('lab30').clientWidth+2,'Narrow timeline frame fits');
 tab30(1);await snapshot('tinyAuto30');await snapshot('normal');
 tab30(3);await batch30();check(l.reports.length===6,'Batch demo audit');await snapshot('quality30');
 check(await native28('report30',{content:csv30(l.reports)}),'Save quality CSV');
 const energy=new AudioBuffer({length:44100*4,sampleRate:44100,numberOfChannels:1});
 energy.getChannelData(0).fill(.25,22050,44100);energy.getChannelData(0).fill(.4,88200,110250);
 const analysis=energy30(energy),lines=sync30('one\ntwo',analysis);
 check(lines[0].start===500&&lines[1].start===2000,'Detect voice bursts and distribute text by activity');
 let real;
 try{real=await asFile('/test-vocal.mp3','sample.mp3')}catch{}
 const buf=real?await new OfflineAudioContext(2,1,44100).decodeAudioData(await real.arrayBuffer()):energy;
 tab30(1);l.buffers=[buf];l.time=500;
 await split30();
 check(l.buffers.length===3&&l.buffers[1].length===buf.length&&l.buffers[2].length===buf.length,'Offline stereo separation '+(real?'music':'signal')+' '+buf.duration+'s '+$('status30').textContent);
 check(l.buffers[1].getChannelData(0).some((v,i)=>Math.abs(v-l.buffers[2].getChannelData(0)[i])>.005),'Different stem samples');
 if(real){
  check(l.analysis.cues.length>0,'Sung sample onset candidates '+l.analysis.cues.length);
  check(sync30('one\ntwo',l.analysis).length===2,'Music sample automatic draft');
 }
 const muted=audio.muted;audio.muted=true;play30();await wait(140);
 check(time30()>500,'Stem preview clock');
 $('source30').value='2';$('source30').onchange();check(l.node.buffer===l.buffers[2]&&time30()>500,'Switch to accompaniment in place');pause30();audio.muted=muted;
 const original=doc,wasDirty=dirty;
 tab30(0);
 const fields=$('grid30').children[4].querySelectorAll('input');
 fields[2].value='uriui yeoreumi jeomureo';fields[3].value='Our summer fades';fields[2].onchange();
 close30(true);
 check(dirty&&timing(4)===17100&&displayLines()[4].reading.includes('uriui'),'Apply corrected multilingual lines');
 seek(17750);switchTo('focus');render(true);await wait(100);
 check(document.querySelector('.primaryVerse .active .reading30')?.textContent.includes('uriui'),'Pronunciation rendered');
 await wait(2200);await snapshot('layers30');switchTo('library');doc=original;dirty=wasDirty;delta=0;setTrack();drawList();seek(17750);render(true);
}
