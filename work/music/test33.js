async function testSync33(){
 const data=rows30(parseLyrics('[00:00.50]전\n[00:01]첫\n[00:02]<00:02>두<00:02.50>번\n[00:03]끝\n[00:06]후'));
 const fit=bounded33(data,1,3,1200,4000,82000);
 check(fit[2].start===2600&&fit[2].text.includes('03.30')&&fit[1].start===1200&&fit[3].start===4000,'Anchor correction scales words and lines');
 check(fit[0]===data[0]&&fit[4]===data[4],'Keep outer lines unchanged');
 for(const [a,b] of [[1000,1000],[6000,3000],[250,4000],[1000,6500],[1000,82000]]){
  let fail=false;try{bounded33(data,1,3,a,b,82000)}catch{fail=true}check(fail,'Reject unsafe range '+a+' '+b);
 }
 check(trim33(data,2,'end',-200,82000)[2].text.includes('02.40'),'Trim line with word tags');
 check(roman33('きょう カッパ シャツ スーパー がっこう')==='kyou kappa shatsu suupaa gakkou','Japanese kana transliteration');
 let blocked=false;
 try{bounded33(data,3,4,2400,6000,82000)}catch{blocked=true}
 check(blocked,'Protect prior word across selected boundary');
 check(issues33(data,82000,{cues:[500,1000,2210,3000,6000]})[2][0]===1,'Flag a 210 ms waveform mismatch');
 check(issues33([{start:1000,end:null,text:'x'},{start:1000,end:null,text:'y'}],8000)[1][0]===2,'Mark duplicate as an error');
 const ending=trim33(data,2,'end',-200,82000);
 check(parseLyrics(exportLyrics({meta:[],rows:ending,adjust:0},0)).rows.some(r=>r.start===2800&&!r.text),'End handle survives LRC export as silence');
 const pair=[{start:1000,end:null,text:'{A} 왼쪽'},{start:1000,end:null,text:'{B} 오른쪽'}];
 checkTimes33(pair,1,1,8000,[pair[0],{...pair[1],start:2000}]);
 check(issues33(pair,8000).every(m=>m[0]===0),'Allow alignment of simultaneous duet parts');
 const before=doc;
 doc=parseLyrics('[00:01]{A} 나의 노래\n[00:01]{B} 너의 노래\n[00:04]{AB} 함께');
 check(displayLines().length===2&&displayLines()[0].partner.text==='너의 노래'&&!diagnose(doc,0,82000).bad.size,'Pair duet without duplicate error');
 switchTo('focus');seek(1500);render(true);await wait(1050);
 check(document.querySelector('.primaryVerse .active .partner33')?.textContent.includes('너의 노래'),'Duet focus rendering');
 await snapshot('duet33');
 doc=before;switchTo('library');seek(17750);render(true);
 const base=exportLyrics(doc,delta),saved=getPref('outputs33',{}),key=await native28('output33');
 check(!key||/^[A-F0-9]{64}$/.test(key),'Default output device key '+(key?'available':'unavailable'));
 storePref('outputs33',{mock:850});applyDelay33('mock');
 check(at===3&&exportLyrics(doc,delta)===base,'Device latency shifts presentation only');
 switchTo('edit');render(true);check(at===4,'Bypass latency in editor');
 storePref('outputs33',saved);applyDelay33(key);switchTo('library');seek(17750);
 $('settings').click();prefPage32(1);await snapshot('output33');$('prefs').close();prefPage32(0);
 await open30();const l=lab30;await l.archiveReady;
 check(!l.recovering,'Studio versions indexed store available');
 const canvas=$('wave30');
 for(const side of ['start','end']){
  const b=l.blocks.find(b=>b.i===4),x=side==='start'?b.a+6:b.b-8;
  canvas.onpointerdown({offsetX:x,offsetY:canvas.clientHeight-10,clientX:x,target:canvas});
  canvas.onpointermove({clientX:x+zoom30()*(side==='start'?100:-100)});canvas.onpointerup({});
  check(side==='start'?l.rows[4].start===17100:l.rows[4].end===l.rows[5].start-100,'Waveform handle '+side);history30(false);
 }
 l.selected=new Set([2,8]);$('range33').click();
 $('time331').value=clock(l.rows[8].start+600,true);$('time331').oninput();
 check(l.preview?.[4].start>17000&&!$('fit33').disabled,'Selection preview');
 $('find33').click();check(l.wave33.cues.length>0&&$('audit33').childElementCount===l.rows.length,'Non-AI waveform inspection');
 check($('fit33').getBoundingClientRect().bottom<=$('region33').getBoundingClientRect().bottom+1,'Apply button visible');
 await snapshot('range33');await snapshot('tinyRange33');
 check($('lab30').scrollWidth<=$('lab30').clientWidth+1&&$('tabs30').scrollWidth<=$('tabs30').clientWidth+1,'Narrow range fits');await snapshot('normal');
 const originalMute=audio.muted;audio.muted=true;
 nextReview33([{t:2000,i:0},{t:5000,i:1}]);await wait(3420);
 check(l.node&&l.review.length===0&&time30()>4200,'Continuous review advances to next clip');pause30();audio.muted=originalMute;
 $('fit33').click();check(l.rows[4].start>17000&&l.tab===0,'Commit preview');
 history30(false);check(l.rows===l.initial,'Undo anchor changes');
 const sample=l.rows.slice();sample[4]={...sample[4],text:'きょう || 오늘'};change30(sample);
 l.selected=new Set([4]);$('kana33').click();check(l.rows[4].text==='きょう || kyou || 오늘','Kana preserves translation');
 const edit=$('grid30').children[4].querySelectorAll('input')[1];edit.focus();edit.value='あした';edit.oninput();
 await wait(800);const savedDraft=await record33('get',draftKey33(l));
 check(savedDraft?.rows[4].text.startsWith('あした'),'Capture uncommitted studio input');
 edit.onchange();edit.blur();
 restore33(savedDraft);check(l.rows[4].text.startsWith('あした'),'Restore draft');
 tab30(5);await keep33(l,{...capture33(l),name:'발음 수정본'});
 const one=l.choice;await keep33(l,{name:'원문 · 첫 검수',rows:l.initial});
 const two=l.choice;check(one.id!==two.id&&$('versions33').childElementCount>=2,'Multiple named versions');
 await snapshot('shelf33');await snapshot('tinyShelf33');await snapshot('normal');
 $('compare33').click();check(l.ref===two.rows&&l.tab===2,'Compare named version');
 tab30(5);selectVersion33(two);$('load33').click();
 check(l.rows[4].text===l.initial[4].text&&l.tab===0,'Load version');
 await record33('delete',one.id);await record33('delete',two.id);
 close30(false,true);check(!await record33('get',draftKey33(l)),'Discard clears temporary recovery record');
 seek(17750);render(true);
}
