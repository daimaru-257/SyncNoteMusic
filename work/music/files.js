let embedded=false;
function setTrack(){
 show('title',isDemo?'별이 머무는 밤':doc.title||trackName||'음원을 열어 주세요');
 show('artist',isDemo?'SyncNote  ·  연주곡':doc.artist||lyricName||(trackName?'가사 파일을 열어 주세요':'음원 파일을 선택하세요'));
 $('demo').hidden=!isDemo;
 if(embedded)$('artist').textContent='MP3 내장 가사'+(doc.artist?'  ·  '+doc.artist:'');
 $('artist').title=lyricName;$('title').title=trackName;
}
function detach(){
 audio.pause();stopLoop();audio.removeAttribute('src');audio.load();if(url)URL.revokeObjectURL(url);
 url='';duration=virtualTime=0;peaks=null;trackName='';wave.setAttribute('aria-valuemax','0');sizeWave();
}
function attach(blob,initial=0){
 url=URL.createObjectURL(blob);
 const src=url;seekStart=initial;
 audio.onloadedmetadata=()=>{
  if(url!==src||!isFinite(audio.duration))return;
  duration=Math.round(audio.duration*1000);wave.setAttribute('aria-valuemax',audio.duration);
  audio.playbackRate=Number($('speed').value);
  checkTimes();seek(seekStart);render(true);sizeWave();
 };
 audio.onerror=()=>{
  if(src!==url||!audio.error)return;
  duration=0;peaks=null;checkTimes();sizeWave();render(true);
  toast('이 음원을 열 수 없습니다. MP3 또는 WAV 파일을 사용해 보세요.');
 };
 audio.src=src;audio.load();
}
async function readPeaks(file){
 const src=url;
 if(file.size>100*1024*1024)return;
 try{
  const buffer=await file.arrayBuffer();if(src!==url||audio.duration>1800)return;
  const decoder=new OfflineAudioContext(1,1,12000);
  const recording=await decoder.decodeAudioData(buffer);
  if(url!==src)return;
  peaks=samplePeaks(recording.getChannelData(0));sizeWave();
 }catch{ /* The progress bar stays usable if the browser only supports streaming playback. */ }
}
function replaceLyrics(data,name,fromMp3=false){
 embedded=fromMp3;
 stopLoop();doc=data;lyricName=name;delta=savedOffset();dirty=false;virtualTime=0;
 if(!duration&&doc.rows.length)virtualTime=Math.max(0,timing(0));
 setTrack();drawList();
}
function leaveExample(){if(isDemo){isDemo=false;detach();replaceLyrics(parseLyrics(''),'')}}
function loadDemo(){
 serial++;detach();isDemo=true;generated??=compose();peaks=generated.peaks;
 replaceLyrics(parseLyrics(demoText),'별이 머무는 밤.lrc');attach(generated.audio,17750);
}
function confirmReplace(){return !dirty||confirm('저장하지 않은 가사 수정 내용을 버리고 다른 파일을 여시겠어요?')}
async function importFiles(files){
 const items=Array.from(files);if(!items.length)return;
 const lyric=items.find(x=>/\.(lrc|txt|srt|vtt)$/i.test(x.name));
 const song=items.find(x=>x.type.startsWith('audio/')||/\.(wav|mp3|flac|ogg|m4a|aac|opus|weba|webm|mp4|wma)$/i.test(x.name));
 if(!lyric&&!song){toast('음원 또는 LRC, SRT, VTT 가사 파일을 선택하세요.');return}
 if((lyric||isDemo||embedded)&&!confirmReplace())return;
 const job=++serial;let parsed,warning='';
 if(lyric){
  try{
   if(lyric.size>5*1024*1024)throw Error('가사 파일은 5MB 이하로 선택하세요.');
   const buffer=await lyric.arrayBuffer(),a=new Uint8Array(buffer);
   const encoding=a[0]===255&&a[1]===254?'utf-16le':a[0]===254&&a[1]===255?'utf-16be':'utf-8';
   let raw;
   try{raw=new TextDecoder(encoding,{fatal:true}).decode(buffer)}catch{raw=new TextDecoder('euc-kr').decode(buffer)}
   parsed=parseLyrics(raw);
   if(!parsed.rows.length)throw Error('시간 표시를 찾지 못했습니다. [00:01.00]가사 형식을 확인하세요.');
   if(parsed.notes.length)warning='가사 시간에 확인할 부분이 있습니다. 시간 검사 결과를 확인하세요.';
  }catch(e){warning=e.message;parsed=null}
 }
 const auto=song&&!lyric&&(isDemo||embedded||!doc.rows.length)&&/\.mp3$/i.test(song.name);
 if(auto)parsed=await embeddedLyrics(song);
 if(job!==serial)return;
 if(song||parsed){
  audio.pause();leaveExample();
  if(song){
   detach();trackName=song.name.replace(/\.[^.]+$/,'');
   attach(song);readPeaks(song);
   if(!parsed&&!embedded&&doc.rows.length&&!warning)warning='기존 가사를 유지했습니다. 다른 곡이라면 새 가사를 열어 주세요.';
  }
  if(parsed)replaceLyrics(parsed,auto?song.name:lyric.name,!!auto);
  else if(embedded&&song)replaceLyrics(parseLyrics(''),'');
  else {setTrack();checkTimes();render(true)}
 }
 if(warning)toast(warning);
 else if(!url)toast('가사를 불러왔습니다. 음원을 열어 재생하세요.');
 else if(items.length>Number(!!song)+Number(!!lyric))toast('첫 번째 음원과 가사만 사용합니다.');
}
for(const k of ['music','lyrics']){
 const input=$(k+'Input');on(k,()=>input.click());
 input.onchange=()=>{importFiles(input.files);input.value=''};
}
document.addEventListener('dragover',e=>{
 if(document.querySelector('dialog[open]'))return;
 e.preventDefault();document.body.classList.add('drag');
});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('drag')});
document.addEventListener('drop',e=>{
 e.preventDefault();document.body.classList.remove('drag');
 if(!document.querySelector('dialog[open]'))importFiles(e.dataTransfer.files);
});
function openEditor(){
 audio.pause();$('raw').value=doc.raw;show('error','');$('editor').showModal();$('raw').focus();
}
on('edit',openEditor);on('fix',()=>{$('report').close();openEditor()});
on('clearText',()=>{$('raw').value='';$('raw').focus();show('error','')});
on('apply',()=>{
 const data=parseLyrics($('raw').value);
 if(!data.rows.length){
   if(data.raw.trim()&&!data.sub){openMaker(data.raw);return}
   show('error','가사 내용을 입력해 주세요.');return
 }
 if(data.notes.length&&!confirm(data.notes[0]+'\n이대로 적용할까요? 읽을 수 없는 행은 재생과 저장에서 제외됩니다.'))return;
 if(isDemo&&data.raw!==doc.raw)leaveExample();
 if(!url&&data.rows.length)toast('가사를 적용했습니다. 음원을 열어 재생하세요.');
 if(!url&&data.rows.length)virtualTime=Math.max(0,data.rows[0].start+delta+data.adjust);
 stopLoop();doc=data;dirty=true;lyricName=lyricName||'가사.lrc';$('editor').close();setTrack();drawList();
});
function openLine(i){
 const r=doc.rows[i];editIndex=i;
 show('lineError','');$('stamp').value=clock(timing(i),true);$('word').value=r.text;
 $('setNow').disabled=!duration;
 $('single').showModal();$('stamp').focus();$('stamp').select();
}
function nudge(ms){
 const s=$('stamp').value.trim(),t=parseTime(s.replace(/^-/,''));
 if(!isFinite(t))return show('lineError','분:초.소수 형식으로 입력하세요.');
 $('stamp').value=clock(Math.max(0,(s.startsWith('-')?-t:t)+ms),true);show('lineError','');
}
on('less',()=>nudge(-100));on('more',()=>nudge(100));on('setNow',()=>{$('stamp').value=clock(msNow(),true)});
on('update',()=>{
 const t=parseTime($('stamp').value),start=t-delta-doc.adjust;
 if(!isFinite(t))return show('lineError','00:01.50과 같은 형식으로 입력하세요.');
 if(start<0)return show('lineError','전체 조정 전 시간이 0초보다 빠릅니다. 전체 싱크를 먼저 조정하세요.');
 if(doc.sub){
  if(start>=doc.rows[editIndex].end)return show('lineError','자막이 끝나기 전에 시작해야 합니다.');
  if(!confirm('이 자막을 줄 단위 LRC로 변환하여 수정합니다. 원본 자막의 서식과 읽을 수 없는 행은 제외됩니다. 계속할까요?'))return;
 }
 const updated=editRow(doc,editIndex,start,$('word').value);
 if(updated.rows.length<doc.rows.length)return show('lineError','가사 시간을 확인하세요.');
 stopLoop();doc=updated;dirty=true;$('single').close();drawList();
 toast('한 줄을 수정했습니다.');
});
on('check',()=>{
 const panel=$('problems');panel.replaceChildren();
 if(!issues.messages.length)panel.textContent=duration?'가사 '+doc.rows.length+'줄에서 시간 오류를 찾지 못했습니다.':'시간 형식과 순서에 오류가 없습니다. 음원을 열면 재생 범위도 검사합니다.';
 else for(const s of issues.messages.slice(0,200))panel.append(make('p','',s));
 if(issues.messages.length>200)panel.append('외 '+(issues.messages.length-200)+'건');
 $('report').showModal();
});
on('save',()=>{
 if(!doc.rows.length)return;
 if((doc.notes.length||timing(0)<0)&&!confirm('읽을 수 없는 행은 제외하고, 음수 시간은 0초로 저장합니다. 계속할까요?'))return;
 const blob=new Blob([exportLyrics(doc,delta)],{type:'text/plain;charset=utf-8'});
 const anchor=document.createElement('a');anchor.href=URL.createObjectURL(blob);
 anchor.download=(lyricName.replace(/\.[^.]+$/,'')||trackName||'가사')+'_sync.lrc';
 document.body.append(anchor);anchor.click();anchor.remove();
 setTimeout(()=>URL.revokeObjectURL(anchor.href),30000);dirty=false;
 toast('LRC 다운로드를 요청했습니다. 원본 파일은 그대로 유지됩니다.');
});
on('help',()=>$('guide').showModal());
on('example',()=>{if(confirmReplace()){$('guide').close();loadDemo()}});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
loadDemo();
