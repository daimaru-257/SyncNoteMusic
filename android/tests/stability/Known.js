for(const ext of ['srt','vtt'])attempt('01',()=>{
 const raw=samples['nobr.'+ext];fresh(raw);
 record('01-base-'+ext,doc.rows.length===2&&paintsAt(doc,5500).join()==='1',rows());
 rawApply(raw.replace('First\n\n2','First\n2'));
 record('01-'+ext,doc.rows.length===2&&paintsAt(doc,5500).join()==='1',{view:sheetType,rows:rows(),at5500:paintsAt(doc,5500),notes:doc.notes});
});
for(const ext of ['SRT','WebVTT','TTML','LRC'])for(const explicit of [false,true])attempt('02',()=>{
 fresh(samples['late.lrc']+(explicit?'<00:20>':''));
 const result=exportFormat(ext);if(!result)throw Error('no output '+ext);
 const d=parseLyrics(result);
 record('02-'+(explicit?'base-':'')+ext,paintsAt(d,17500).includes(1),{stop:d.rows[1]?.until??d.rows[1]?.end,active:paintsAt(d,17500)});
});
for(const kind of ['end','dur'])attempt('03',()=>{
 fresh(samples['pause-'+kind+'.ttml']);const out=exportFormat('TTML');
 const para=out.split('</p>')[0].split('<p ').at(-1);
 record('03-'+kind,para.includes('end="1000ms"')&&para.includes('end="4000ms"'),para);
});
for(const [name,source] of [['br',samples['gap.ttml']],['space',samples['gap.ttml'].replace('<br/>',' ')],['base',samples['gap.ttml'].replace('첫째','첫째 ').replace('<br/>','')]])attempt('04',()=>{
 fresh(source);const before=rowText(doc.rows[0]);
 const file=exportFormat('TTML');const after=rowText(parseLyrics(file).rows[0]);
 record('04-'+name,before==='첫째 둘째'&&after===before,{before,after});
});
for(const method of ['raw','part','timeline'])attempt('05',()=>{
 const raw=samples['duet.lrc'];fresh(raw,3400);
 if(method==='raw')rawApply(raw.replace('B:','A:'));
 if(method==='part'){structure(1);pressText('A')}
 if(method==='timeline'){timelinePanel(1);box.querySelector('[aria-label="화자"]').value='A';pressText('변경 미리보기');if(sheetType==='compare')pressText('변경 적용')}
 record('05-'+method,partOf(doc.rows[1].text)==='B',{voices:doc.rows.map(r=>partOf(r.text)),active:paintsAt(doc,3400),errors:diagnose(doc,0,82000).messages});
});
for(const method of ['range','raw'])attempt('06',()=>{
 fresh(samples['over.srt']);const updated=intervalChange(doc,0,1,1000,'*',0,82000);
 if(method==='raw')rawApply(updated);else{rangePanel(0);box.querySelectorAll('input')[2].value='1000';pressText('보정 미리보기');if(sheetType==='compare')pressText('변경 적용')}
 record('06-'+method,doc.raw===updated,{view:sheetType,rows:rows(),expected:updated});
});
for(const ms of [990,1000,1010])for(const method of ['range','global'])attempt('07',()=>{
 fresh(samples['tail.lrc']);
 if(method==='range'){rangePanel(0);box.querySelectorAll('input')[2].value=ms;pressText('보정 미리보기');if(sheetType==='compare')pressText('변경 적용')}else nudge(ms);
 const end=doc.rows[1].start+delta;
 record('07-'+method+ms,end===(ms<=1000?81000+ms:81000),{end,view:sheetType});
});
for(const ext of ['ttml','lrc'])attempt('08',()=>{
 fresh(samples['phrase.'+ext]);lyricFinder();type('하나둘','input');record('08-local-'+ext,box.textContent.includes('1줄'),box.textContent);
});
for(const [name,raw] of [['label',samples['bracket.lrc']],['base','[00:01]Intro\n[00:05]Chorus']])attempt('09',()=>{
 fresh(raw);revisions();listRevisions({id,items:[{raw,when:1798128000000,delta:0}]});
 record('09-'+name,box.textContent.includes('Chorus'),{summary:cleanLine(raw),shown:box.textContent.slice(-35)});
});
for(const method of ['timeline','replace'])attempt('10',()=>{
 fresh(samples['empty.lrc']);
 if(method==='timeline'){timelinePanel(0,2);box.querySelector('[aria-label*="번역 ·"]').value='Changed';pressText('변경 미리보기')}
 else{replacePanel();const [a,b]=box.querySelectorAll('input');a.value='Meaning';b.value='Changed';pressText('전체 미리보기')}
 if(sheetType==='compare')pressText('변경 적용');
 record('10-'+method,rowText(doc.rows[0])==='||Read||Changed'&&doc.rows[0].until===5000,{view:sheetType,rows:rows()});
});
for(const negative of [false,true])attempt('11',()=>{
 fresh(negative?samples['offset.lrc']:samples['offset.lrc'].split('\n').slice(1).join('\n'));
 timelinePanel(0);const f=box.querySelector('[aria-label="트랙 시작"]'),before=f.value;pressText('+10 ms');
 record('11-'+(negative?'negative':'positive'),editTime(f.value)===editTime(before)+10,{before,after:f.value});
});

const reject=fn=>{try{fn();return false}catch{return true}};
for(const ext of ['srt','vtt']){
 const source=samples['nobr.'+ext],d=parseLyrics(source);
 const updated=validateLyricEdit(d,0,source.replace('First','First\nSecond line --> notes'),0,82000,{raw:true});
 const single=validateLyricEdit(d,0,source.split('First')[0]+'First',0,82000,{raw:true});
 record('01-multiline-'+ext,updated.rows.length===2&&single.rows.length===1,rows(updated));
}
const literal='00:00:03,000 --> 00:00:06,000';
const sub=parseLyrics(subtitles(parseLyrics('[00:01]First||'+literal),0,82000,'srt'));
record('01-literal',!sub.notes.length&&sub.rows[0].text==='First||'+literal,rows(sub));
const tail=parseLyrics('[00:10]Text||Read||Last <00:18>word');
const again=parseLyrics(subtitles(tail,0,0,'vtt'));
record('02-translation',again.rows[0].end>18000,rows(again));
const direct=samples['gap.ttml'].replace('<br/>','');
const connected=parseLyrics(exportTTML(parseLyrics(direct),0,82000));
record('04-connected',rowText(connected.rows[0])==='첫째둘째',rows(connected));
const masked='[00:01]A: lead<00:09>\n[00:03]B: reply<00:07>\n[00:05]A: next<00:08>';
record('05-masked',reject(()=>validateLyricEdit(parseLyrics(masked),0,masked.replace('B:','A:'),0,82000,{expected:3})),masked);
const fixed=parseLyrics(samples['duet.lrc']);
const accepted=validateLyricEdit(fixed,0,fixed.raw.replace('B:','AB:'),0,82000,{expected:3});
record('05-allow',partOf(accepted.rows[1].text)==='AB',rows(accepted));
const clear=parseLyrics(samples['tail.lrc']);
record('07-text',reject(()=>validateLyricEdit(clear,0,clear.raw+'New',1000,82000)),clear.raw);
const tagged=cleanLine('[ti:Sample]\n[00:01][Intro]\n[00:02.5][Chorus]');
record('09-metadata',tagged==='[Intro]\n[Chorus]',tagged);
fresh(samples['offset.lrc']);timelinePanel(0);pressText('+10 ms');pressText('변경 미리보기');
if(sheetType==='compare')pressText('변경 적용');
record('11-apply',doc.rows[0].start===1010&&doc.adjust===-1200,rows());
record('11-source',reject(()=>layerChange(doc,0,0,'Test',-10,'',null,0,82000)),rows());
