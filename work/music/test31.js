async function testSuite31(){
 const hz=44100,n=hz,buffer=new AudioBuffer({sampleRate:hz,length:n,numberOfChannels:1});
 const a=buffer.getChannelData(0);
 for(let i=0;i<n;i++)a[i]=.2*Math.sin(i*440*2*Math.PI/hz);
 const peak=b=>{const fft=spectrum31(b.getChannelData(0),22050);return Math.round(fft.indexOf(Math.max(...fft))*hz/2048)};
 check(Math.abs(peak(buffer)-440)<15,'FFT 440 Hz');
 const up=await pitchShift31(buffer,12),down=await pitchShift31(buffer,-12);
 check(up.length===n&&down.length===n&&Math.abs(peak(up)-880)<24&&Math.abs(peak(down)-220)<24,'Pitch +/- octave and duration');
 check(pcm31(buffer,0,n,1).length===n*2,'WASAPI stereo packing');
 for(const number of [44100,48000]){
  try{const rate=await native28('wasProbe',{number});check(rate===number,'WASAPI device capability '+rate)}
  catch(e){send('log:WASAPI unsupported '+number+' '+e.message)}
 }
 await native28('wasBegin',{number:n,name:'44100'});
 check(await native28('wasData',{content:encode30(pcm31(buffer,0,n,0))})===n*4,'Exclusive bridge length');
 await native28('wasStop');
 gainMode31='track';
 check(level31({gain31:-6}).factor<.51&&level31({gain31:9,peak31:1}).factor===1,'ReplayGain track and peak cap');
 check(level31({},buffer).label.includes('RMS'),'Untagged fallback');
 gainMode31='album';check(level31({albumGain31:-5,gain31:1}).db===-5,'Album gain preferred');gainMode31='off';
 const prevStyle=style31;applyStyle31(null);
 await openSuite31();check(stage31.ready&&$('lyric31').textContent==='우리의 여름이 저물어','Stage synchronized words');
 $('vol31').value=0;await play31();await wait(230);check(stageTime31()>17800,'Stage clock advances');pause31();
 $('seek31').value=17750;$('seek31').oninput({target:$('seek31')});$('seek31').onchange();
 check(stageTime31()===17750,'Stage seek');
 await snapshot('stage31');$('large31').click();$('visual31').selectedIndex=2;await snapshot('ring31');$('large31').click();
 await snapshot('tinyStage31');check($('suite31').scrollWidth<=$('suite31').clientWidth+2,'Narrow stage fits');
 await snapshot('normal');
 let sample31;
 try{sample31=await asFile('/test-vocal.mp3','vocal-test.mp3')}catch{}
 if(sample31){
  const original=await new OfflineAudioContext(2,1,44100).decodeAudioData(await sample31.arrayBuffer());
  stage31.buffers=[original];stage31.time=0;await karaoke31();
  check(stage31.buffers.length===3&&$('source31').selectedIndex===1&&stage31.current===stage31.buffers[1],'Karaoke backing automatically selected');
  $('pitch31').value=2;await play31();await wait(100);
  check(stage31.node.buffer.length===original.length&&stageTime31()>0,'Karaoke backing pitched without duration change');pause31();
 }
 await tab31(1);$('accent31').value='#9afacf';$('saveStyle31').click();
 check(document.body.classList.contains('custom31')&&getPref('style31',{}).accent==='#9afacf','Custom style');await snapshot('theme31');saveStyle31(prevStyle);
 albums31.length=plugins31.length=0;
 await tab31(2);$('name31').value='오래 기억할 여름';chosen31=demos.slice(0,4).map(t=>t.id);albumRows31();
 $('chosen31').querySelectorAll('button')[1].click();saveAlbum31();
 check(getPref('albums31',[])[0].ids[0]==='demo1','Virtual album reorder and save');await snapshot('album31');
 albums31.length=0;storePref('albums31',[]);
 const group=duplicateGroups31([{title:'봄',artist:'A',id:'1'},{title:'봄 (복사본)',artist:'a',id:'2'},{title:'봄',artist:'A',id:'3'}],{'1':'hash','2':'hash','3':'other'});
 check(group.length===2&&group[0].items.length===2,'Exact vs similar groups');
 await tab31(4);recordDay('demo0',32000,true);$('today31').click();$('historyQuery31').value='서하';history31();
 check($('history31').querySelectorAll('.item31').length===1,'Date and artist filter');
 delete daily26[localDay()];
 await tab31(5);addPlugin31();check(pluginTracks31(plugins31[0]).length===6,'Declarative plugin load and live filter');
 let rejected=false;try{validatePlugin31('{"api":1,"name":"bad","type":"script","code":"x"}')}catch{rejected=true}
 check(rejected,'Reject executable plugin');await snapshot('plugins31');
 plugins31.length=0;storePref('plugins31',[]);closeSuite31();seek(17750);
}
async function testLocal31(){
 const paired=await native28('duplicateTest31',{key:nowTrack.id});
 check(Object.keys(paired.hashes).length===2&&new Set(Object.values(paired.hashes)).size===1,'Native duplicate hashes on copied audio');
 const result=await native28('duplicates31');check(!result.failed&&Object.keys(result.hashes).length===0,'Skip singleton file sizes');
 check(localSongs[0].size===352844,'Catalog file size');
}
