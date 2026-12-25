let stats={last:{},blank:{},moves:{},duration:{},who:{},boundary:{}};
function count(k,v){const s=stats[k];s[v]=(s[v]||0)+1}
for (let s=1;s<=5;s++)for(let t=1;t<=10;t++)for(const ext of ['srt','vtt'])for(const stop of [true,false]){
 const start=clock(1000*s,true),word=clock((s+t)*1000,true),end=stop?'<'+clock((s+t+2)*1000,true)+'>':'';
 const d=parseLyrics('['+start+']First <'+word+'>Last'+end);
 const out=parseLyrics(subtitles(d,0,82000,ext));
 count('last',(stop?'explicit':'implicit')+(out.rows[0].end<=(s+t)*1000?'Cut':'OK'))
}
for(const ext of ['srt','vtt'])for(let i=1;i<=10;i++){
 const raw=(ext==='srt'?'':'WEBVTT\n\n')+Array.from({length:11},(_,k)=>[k+1,cueTime(k*3000,ext==='srt'?',':'.')+' --> '+cueTime(k*3000+2000,ext==='srt'?',':'.'),'Row '+(k+1)].join('\n')).join('\n\n');
 const before=parseLyrics(raw),after=raw.replace('Row '+i+'\n\n','Row '+i+'\n');
 try{const d=validateLyricEdit(before,0,after,0,82000,{raw:true});count('blank',d.rows.length===10&&!d.notes.length?'missed':'ok')}catch{count('blank','blocked')}
}
for(const n of [2000,3000,4000,5000,6000])for(const adj of [-500,-100,100,500,1000]){
 const base=parseLyrics(samples['over.srt'].replace('00:00:04,000 -->',cueTime(n,',' )+' -->'));
 const moved=intervalChange(base,0,1,adj,'*',0,82000);const key=n<5000?'overlapping':'separate';
 try{validateLyricEdit(base,0,moved,0,82000,{expected:2});validateLyricEdit(base,0,moved,0,82000,{raw:true});count('moves',key+'OK')}catch(e){count('moves',key+'Blocked')}
}
for(let n=100;n<=2000;n+=100){
 const raw=samples['pause-dur.ttml'].replaceAll('dur="1s"','dur="'+n+'ms"'),control=raw.replace('dur="'+n+'ms"','end="'+n+'ms"').replace('dur="'+n+'ms"','end="'+(3000+n)+'ms"');
 const ref=parseLyrics(control),d=parseLyrics(raw);
 count('duration',exportTTML(d,0,82000)===exportTTML(ref,0,82000)?'same':'changed')
}
for(const voice of ['A','B','AB'])for(const who of ['A','B','AB'])if(voice!==who){
 const d=parseLyrics(samples['duet.lrc'].replace('A:',voice+':').replace('B: Reply',who+': Reply'));
 const raw=rewriteLines(d,new Map([[1,[{start:3000,text:voice+': Reply<00:05>'}]]]));
 const allow=p=>{try{validateLyricEdit(d,0,raw,0,82000,p);return true}catch{return false}};
 count('who',!allow({expected:3})&&!allow({raw:true})?'blocked':'bypass')
}
for(let t=100;t<=2000;t+=100){
 const raw='[01:14]Last<'+clock(82000-t,true)+'>\n['+clock(82000-t,true)+']',d=parseLyrics(raw);
 validateLyricEdit(d,0,raw,t,82000);
 try{intervalChange(d,0,1,t,'*',0,82000);count('boundary','ok')}catch{count('boundary','blocked')}
}
show('stats',stats)

