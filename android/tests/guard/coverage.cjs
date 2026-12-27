'use strict';
// Match executed checks only. An unlinked history entry stays open.
const fs=require('fs'),path=require('path'),dir=process.argv[2],results=process.argv[3];
const lines=name=>fs.readFileSync(path.join(dir,name+'.log'),'utf8').trim().split(/\r?\n/);
const recent=lines('recent'),prior=lines('prior'),legacy=lines('legacy');
const report=JSON.parse(fs.readFileSync(results,'utf8').replace(/^\uFEFF/,'')),matrix=new Map();
if(!report.apkSha256||report.apkSha256!==fs.readFileSync(path.join(dir,'apk.sha256'),'utf8').trim())throw Error('Mismatched APK');
for(const group of [recent,prior,legacy])if(group.at(-1)!=='done'||group.some(x=>/^(FAIL|BROKEN|ERROR|4310 FAIL)/.test(x)))throw Error('Incomplete suite');
function record(id,checks){if(!checks.length)throw Error('No checks for '+id);matrix.set(id,checks)}
for(const s of recent){
 let id=s.match(/^PASS (\d+-\d\d) /)?.[1];if(id)record(id,[...(matrix.get(id)||[]),s])
}
for(let n=1;n<=7;n++)record('439-0'+n,prior.filter(s=>s.startsWith('4310 PASS 0'+n+' ')));
for(let n=1;n<=13;n++){
 const prefix=String(n).padStart(2,'0'),checks=report.observations.filter(x=>x.issue.startsWith(prefix+'-'));
 if(checks.some(x=>!x.pass))throw Error(prefix);
 record('3610-'+prefix,checks.map(x=>'stability '+x.issue))
}
// Representative checks, in the original issue order. Empty positions need separate verification.
const patterns={
360:['SRT no-space arrow+VTT no-space arrow','escape M3U8 hash filename+recover older hash exports','VTT literal symbols',null,'repeat updates without interrupting','drag reaches last track beyond page'],
361:['text-only change preserves relative','SRT retains literal brackets','warn before exporting a list with miss','chart child retains back navigation','reject stamp at explicit end','overlapping subtitle resumes',null,'literal WebVTT times survive'],
362:['translation edit preserves reading','merge mixed layers by role','translated cue end SRT+translated cue end VTT','selected third cue and offset','overlap covers longest end','bookmarks clears outside loop+findMarks clears outside loop','VTT literal survives interval','backup both sort keys','open queue follows native list+stale button ignored'],
363:['apply preserves newer text draft','srt re-tap keeps intentional+vtt re-tap keeps intentional','srt overlap visible in player','retain explicit ends when re-tap','TTML reading role+timeline reading field','escaped literal after conversion','review returns to compensated','split uses original end','negative draft applies','unmasked gap','scrub outside loop clears'],
364:['opening a different text preserves','multi-time cues in playback order','split paired layers','search next retains the selected+enqueue old registration','favorite survives alias+album order survives alias','album and artist pins use remain','merged artist has one pin','overlap with non-adjacent','two taps restore shifted',null],
365:['insert before existing line+word times follow moved cue','invalid srt cue+select bad vtt block','edit a shared language boundary','equivalent end precision folded','already present recording excluded','same-file M3U entries','warn before trimming SRT+warn before trimming WebVTT','report subtitle beyond track length','reject new same-voice overlap lrc','visible and total counts with excluded'],
366:['undo link retains five','review selects highlighted cue','srt non-adjacent collision+vtt non-adjacent collision','single add moves previous','split at complete Hangul syllable','current lyrics canonical match','M3U roundtrip exact registrations','SRT edit escapes literal','srt preserves both missing layer+vtt preserves both missing layer'],
367:['srt reimport after removal One+vtt reimport after removal One','lyric seeks 200ms','saved split excludes device delay','srt nested overlap leaves edit+srt reject new overlap without losing','bracket text stays literal','srt reimport after removal Translation','swipe preserves queued recording+bookmark opens chosen','NFD needle NFC source','pair languages paired-nfd','split preserves existing spaces'],
368:['merge.lrc keeps the outer end','duet lead remains visible','leading timestamp is literal','TTML records end after main text removal','paired.srt rejects overflow','late translation leaves input intact','seek and loop match',null,'title.lrc replaces bracket text','no invisible timing unit'],
369:['preview back keeps row range+preview back retains text','srt new broken cue+vtt new broken cue','repeated line individual edit','mixed.lrc entire selected layer','editor and TTML agree','late translation end rejected','srt raw editor blocks new overlap+vtt raw editor blocks new overlap','empty primary uses row start','duet detects same part','LRC clear marker at duration','angle text replace and TTML round trip']
};
Object.assign(patterns,{
 101:['failed commit retains source, draft and editor'],
 240:['fully restore last visible row after bars return'],
 300:['lyric seeks 200ms 1.5x',null,'shuffled edit also updates original order+swipe next keeps shuffle enabled',null,null,null,null,null,'stale playlist edit rejected',null,null,'failed save does not delete playlist from memory+failed save does not change favorite'],
 320:['square artwork on return from mini queue']
});
for(const [v,g] of Object.entries(patterns))g.forEach((pattern,i)=>{
 if(!pattern)return;let checks=pattern.split('+').flatMap(p=>{let hits=legacy.filter(l=>l.startsWith('PASS '+p));if(!hits.length)throw Error('Missing check '+p);return hits});
 record(v+'-'+String(i+1).padStart(2,'0'),checks);
});
const timer=lines('remaining-time')[0];
if(!timer.startsWith('PASS 82008 countdown positions'))throw Error('Countdown validation missing');
record('370-01',[timer]);
const cases=JSON.parse(fs.readFileSync(path.join(__dirname,'cases.json'),'utf8'));
if(cases.length!==305||new Set(cases.map(x=>x.id)).size!==305||[...matrix.keys()].some(id=>!cases.find(x=>x.id===id)))throw Error('Check condition IDs');
const rows=cases.map(c=>({...c,checks:matrix.get(c.id)||[]}));
fs.writeFileSync(path.join(dir,'coverage.json'),JSON.stringify(rows,null,2));
console.log('Matched conditions',matrix.size,'Pending',rows.length-matrix.size);
